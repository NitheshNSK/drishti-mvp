"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChallengeController = void 0;
const User_1 = __importDefault(require("../models/User"));
const Challenge_1 = __importDefault(require("../models/Challenge"));
const Transaction_1 = __importDefault(require("../models/Transaction"));
const Analytics_1 = require("../models/Analytics");
const uuid_1 = require("uuid");
class ChallengeController {
    static async getDailyChallenges(req, res) {
        try {
            const userId = req.user.userId;
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const tomorrow = new Date(today);
            tomorrow.setDate(today.getDate() + 1);
            let challenges = await Challenge_1.default.find({
                userId,
                isDaily: true,
                expiresAt: { $gte: today, $lt: tomorrow }
            }).sort({ difficulty: 1, createdAt: 1 });
            if (challenges.length === 0) {
                challenges = await ChallengeController.generateDailyChallenges(userId);
            }
            for (const challenge of challenges) {
                if (challenge.isExpired() && challenge.status === 'active') {
                    challenge.status = 'expired';
                    await challenge.save();
                }
            }
            const dailyClaimChallenge = await Challenge_1.default.findOne({
                userId,
                type: 'daily_claim',
                expiresAt: { $gte: today, $lt: tomorrow }
            });
            res.status(200).json({
                success: true,
                data: {
                    challenges: challenges.map(challenge => ({
                        id: challenge._id,
                        challengeId: challenge.challengeId,
                        type: challenge.type,
                        gameType: challenge.gameType,
                        title: challenge.title,
                        description: challenge.description,
                        requirements: challenge.requirements,
                        rewards: challenge.rewards,
                        status: challenge.status,
                        difficulty: challenge.difficulty,
                        progress: challenge.requirements.current / challenge.requirements.target,
                        expiresAt: challenge.expiresAt,
                        completedAt: challenge.completedAt,
                        claimedAt: challenge.claimedAt
                    })),
                    dailyClaim: dailyClaimChallenge ? {
                        id: dailyClaimChallenge._id,
                        status: dailyClaimChallenge.status,
                        streakDay: dailyClaimChallenge.streakDay,
                        rewards: dailyClaimChallenge.rewards,
                        canClaim: dailyClaimChallenge.canClaim(),
                        claimedAt: dailyClaimChallenge.claimedAt
                    } : null,
                    resetTime: tomorrow.toISOString()
                },
                message: 'Daily challenges retrieved successfully'
            });
        }
        catch (error) {
            console.error('Get daily challenges error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching daily challenges'
            });
        }
    }
    static async claimDailyReward(req, res) {
        const startTime = Date.now();
        const sessionId = req.headers['x-session-id'] || (0, uuid_1.v4)();
        try {
            const userId = req.user.userId;
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const tomorrow = new Date(today);
            tomorrow.setDate(today.getDate() + 1);
            const user = await User_1.default.findById(userId);
            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }
            let dailyClaimChallenge = await Challenge_1.default.findOne({
                userId,
                type: 'daily_claim',
                expiresAt: { $gte: today, $lt: tomorrow }
            });
            if (!dailyClaimChallenge) {
                const streakDay = await ChallengeController.calculateLoginStreak(userId);
                dailyClaimChallenge = await ChallengeController.createDailyClaimChallenge(userId, streakDay);
            }
            if (dailyClaimChallenge.status === 'claimed') {
                return res.status(400).json({
                    success: false,
                    message: 'Daily reward already claimed today'
                });
            }
            if (dailyClaimChallenge.status === 'active') {
                dailyClaimChallenge.updateProgress(1);
                await dailyClaimChallenge.save();
            }
            if (!dailyClaimChallenge.canClaim()) {
                return res.status(400).json({
                    success: false,
                    message: 'Daily reward not available for claiming'
                });
            }
            const rewards = dailyClaimChallenge.claimRewards();
            await dailyClaimChallenge.save();
            const balanceBefore = {
                tokens: user.tokenBalance,
                chips: user.chipBalance
            };
            user.tokenBalance += rewards.tokens || 0;
            user.chipBalance += rewards.chips || 0;
            await user.save();
            await Transaction_1.default.create({
                userId,
                type: 'referral',
                amount: rewards.tokens || 0,
                gameData: {
                    challengeId: dailyClaimChallenge.challengeId,
                    challengeType: 'daily_claim',
                    streakDay: dailyClaimChallenge.streakDay,
                    chipReward: rewards.chips || 0
                },
                balanceBefore: balanceBefore.tokens,
                balanceAfter: user.tokenBalance,
                status: 'completed',
                timestamp: new Date()
            });
            await Analytics_1.UserAction.create({
                userId,
                sessionId,
                action: 'daily_claim',
                gameData: {
                    streakDay: dailyClaimChallenge.streakDay,
                    tokensEarned: rewards.tokens,
                    balanceBefore: balanceBefore.tokens,
                    balanceAfter: user.tokenBalance
                },
                timestamp: new Date(),
                ipAddress: req.ip || 'unknown',
                userAgent: req.get('User-Agent') || 'unknown',
                result: {
                    success: true,
                    processingTime: Date.now() - startTime
                }
            });
            res.status(200).json({
                success: true,
                message: `Daily reward claimed! Day ${dailyClaimChallenge.streakDay} streak bonus!`,
                data: {
                    rewards,
                    streakDay: dailyClaimChallenge.streakDay,
                    userBalances: {
                        tokenBalance: user.tokenBalance,
                        chipBalance: user.chipBalance
                    },
                    nextClaimTime: tomorrow.toISOString()
                }
            });
        }
        catch (error) {
            console.error('Claim daily reward error:', error);
            await Analytics_1.UserAction.create({
                userId: req.user.userId,
                sessionId,
                action: 'daily_claim',
                gameData: { error: error instanceof Error ? error.message : 'Unknown error' },
                timestamp: new Date(),
                ipAddress: req.ip || 'unknown',
                userAgent: req.get('User-Agent') || 'unknown',
                result: {
                    success: false,
                    processingTime: Date.now() - startTime
                }
            });
            res.status(500).json({
                success: false,
                message: 'Server error claiming daily reward'
            });
        }
    }
    static async claimChallengeReward(req, res) {
        const startTime = Date.now();
        const sessionId = req.headers['x-session-id'] || (0, uuid_1.v4)();
        try {
            const { challengeId } = req.params;
            const userId = req.user.userId;
            const challenge = await Challenge_1.default.findOne({
                _id: challengeId,
                userId
            });
            if (!challenge) {
                return res.status(404).json({
                    success: false,
                    message: 'Challenge not found'
                });
            }
            if (!challenge.canClaim()) {
                return res.status(400).json({
                    success: false,
                    message: 'Challenge cannot be claimed',
                    data: {
                        status: challenge.status,
                        progress: challenge.requirements.current / challenge.requirements.target
                    }
                });
            }
            const user = await User_1.default.findById(userId);
            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }
            const rewards = challenge.claimRewards();
            await challenge.save();
            const balanceBefore = {
                tokens: user.tokenBalance,
                chips: user.chipBalance
            };
            user.tokenBalance += rewards.tokens || 0;
            user.chipBalance += rewards.chips || 0;
            await user.save();
            if (rewards.tokens > 0) {
                await Transaction_1.default.create({
                    userId,
                    type: 'referral',
                    amount: rewards.tokens,
                    gameData: {
                        challengeId: challenge.challengeId,
                        challengeType: challenge.type,
                        difficulty: challenge.difficulty,
                        chipReward: rewards.chips || 0
                    },
                    balanceBefore: balanceBefore.tokens,
                    balanceAfter: user.tokenBalance,
                    status: 'completed',
                    timestamp: new Date()
                });
            }
            await Analytics_1.UserAction.create({
                userId,
                sessionId,
                action: 'challenge_claim',
                gameData: {
                    challengeId: challenge.challengeId,
                    challengeType: challenge.type,
                    difficulty: challenge.difficulty,
                    tokensEarned: rewards.tokens,
                    balanceBefore: balanceBefore.tokens,
                    balanceAfter: user.tokenBalance
                },
                timestamp: new Date(),
                ipAddress: req.ip || 'unknown',
                userAgent: req.get('User-Agent') || 'unknown',
                result: {
                    success: true,
                    processingTime: Date.now() - startTime
                }
            });
            res.status(200).json({
                success: true,
                message: `Challenge completed! Rewards claimed!`,
                data: {
                    challenge: {
                        id: challenge._id,
                        title: challenge.title,
                        difficulty: challenge.difficulty,
                        status: challenge.status
                    },
                    rewards,
                    userBalances: {
                        tokenBalance: user.tokenBalance,
                        chipBalance: user.chipBalance
                    }
                }
            });
        }
        catch (error) {
            console.error('Claim challenge reward error:', error);
            await Analytics_1.UserAction.create({
                userId: req.user.userId,
                sessionId,
                action: 'challenge_claim',
                gameData: { error: error instanceof Error ? error.message : 'Unknown error' },
                timestamp: new Date(),
                ipAddress: req.ip || 'unknown',
                userAgent: req.get('User-Agent') || 'unknown',
                result: {
                    success: false,
                    processingTime: Date.now() - startTime
                }
            });
            res.status(500).json({
                success: false,
                message: 'Server error claiming challenge reward'
            });
        }
    }
    static async updateChallengeProgress(userId, condition, progress, gameType) {
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const tomorrow = new Date(today);
            tomorrow.setDate(today.getDate() + 1);
            const challenges = await Challenge_1.default.find({
                userId,
                status: 'active',
                'requirements.condition': condition,
                expiresAt: { $gte: today, $lt: tomorrow },
                $or: [
                    { gameType: gameType },
                    { gameType: 'both' }
                ]
            });
            const completedChallenges = [];
            for (const challenge of challenges) {
                const wasCompleted = challenge.updateProgress(progress);
                await challenge.save();
                if (wasCompleted) {
                    completedChallenges.push({
                        id: challenge._id,
                        title: challenge.title,
                        rewards: challenge.rewards
                    });
                }
            }
            return completedChallenges;
        }
        catch (error) {
            console.error('Update challenge progress error:', error);
            return [];
        }
    }
    static async generateDailyChallenges(userId) {
        const challenges = [];
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);
        const user = await User_1.default.findById(userId);
        if (!user)
            return [];
        const tapChallenges = [
            {
                challengeId: `tap-${userId}-${today.toDateString()}`,
                type: 'tap_challenge',
                gameType: 'tap-to-earn',
                title: 'Daily Tapper',
                description: 'Complete 500 taps today',
                requirements: {
                    target: 500,
                    current: 0,
                    condition: 'tap_count'
                },
                rewards: {
                    tokens: 10,
                    chips: 5,
                    experience: 50
                },
                difficulty: 'easy'
            },
            {
                challengeId: `earn-${userId}-${today.toDateString()}`,
                type: 'tap_challenge',
                gameType: 'tap-to-earn',
                title: 'Token Collector',
                description: 'Earn 5 tokens from tapping',
                requirements: {
                    target: 5,
                    current: 0,
                    condition: 'tokens_earned'
                },
                rewards: {
                    tokens: 15,
                    chips: 10,
                    experience: 75
                },
                difficulty: 'medium'
            }
        ];
        const wheelChallenges = [
            {
                challengeId: `spin-${userId}-${today.toDateString()}`,
                type: 'wheel_challenge',
                gameType: 'lucky-wheel',
                title: 'Lucky Spinner',
                description: 'Spin the wheel 5 times',
                requirements: {
                    target: 5,
                    current: 0,
                    condition: 'spin_count'
                },
                rewards: {
                    tokens: 8,
                    chips: 15,
                    experience: 40
                },
                difficulty: 'easy'
            },
            {
                challengeId: `winner-${userId}-${today.toDateString()}`,
                type: 'wheel_challenge',
                gameType: 'lucky-wheel',
                title: 'Fortune Favors',
                description: 'Win 2 wheel spins',
                requirements: {
                    target: 2,
                    current: 0,
                    condition: 'win_count'
                },
                rewards: {
                    tokens: 20,
                    chips: 25,
                    experience: 100
                },
                difficulty: 'hard'
            }
        ];
        let selectedChallenges = [...tapChallenges];
        if (user.level >= 3) {
            selectedChallenges.push(wheelChallenges[0]);
        }
        if (user.level >= 10) {
            selectedChallenges.push(wheelChallenges[1]);
        }
        for (const challengeData of selectedChallenges) {
            const challenge = await Challenge_1.default.create({
                userId,
                ...challengeData,
                status: 'active',
                expiresAt: tomorrow,
                isDaily: true,
                streakDay: 1
            });
            challenges.push(challenge);
        }
        return challenges;
    }
    static async createDailyClaimChallenge(userId, streakDay) {
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);
        const baseTokens = 5;
        const baseChips = 3;
        const streakMultiplier = Math.min(1 + (streakDay - 1) * 0.1, 2.0);
        return await Challenge_1.default.create({
            userId,
            challengeId: `daily-claim-${userId}-${today.toDateString()}`,
            type: 'daily_claim',
            gameType: 'both',
            title: `Daily Login Bonus - Day ${streakDay}`,
            description: `Claim your daily reward! Streak: ${streakDay} days`,
            requirements: {
                target: 1,
                current: 0,
                condition: 'daily_login'
            },
            rewards: {
                tokens: Math.floor(baseTokens * streakMultiplier),
                chips: Math.floor(baseChips * streakMultiplier),
                experience: 25 * streakDay
            },
            status: 'active',
            expiresAt: tomorrow,
            difficulty: 'easy',
            isDaily: true,
            streakDay
        });
    }
    static async calculateLoginStreak(userId) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const yesterday = new Date(today);
        yesterday.setDate(today.getDate() - 1);
        const dayAfterYesterday = new Date(yesterday);
        dayAfterYesterday.setDate(yesterday.getDate() + 1);
        const yesterdaysClaim = await Challenge_1.default.findOne({
            userId,
            type: 'daily_claim',
            status: 'claimed',
            expiresAt: { $gte: yesterday, $lt: dayAfterYesterday }
        });
        if (yesterdaysClaim) {
            return yesterdaysClaim.streakDay + 1;
        }
        return 1;
    }
}
exports.ChallengeController = ChallengeController;
//# sourceMappingURL=ChallengeController.js.map