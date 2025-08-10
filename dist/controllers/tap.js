"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TapController = void 0;
const User_1 = __importDefault(require("../models/User"));
const Transaction_1 = __importDefault(require("../models/Transaction"));
const Analytics_1 = require("../models/Analytics");
const uuid_1 = require("uuid");
class TapController {
    static async processTaps(req, res) {
        const startTime = Date.now();
        const sessionId = req.headers['x-session-id'] || (0, uuid_1.v4)();
        try {
            const { taps } = req.body;
            const userId = req.user.userId;
            if (!taps || typeof taps !== 'number' || taps <= 0 || taps > 50) {
                await TapController.logUserAction(userId, sessionId, req, 'tap', {
                    success: false,
                    error: 'Invalid tap count',
                    processingTime: Date.now() - startTime
                });
                return res.status(400).json({
                    success: false,
                    message: 'Invalid tap count (must be 1-50 per request)',
                    error: 'validation_error'
                });
            }
            const user = await User_1.default.findById(userId);
            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }
            user.resetDailyLimits();
            const levelBefore = user.level;
            const balanceBefore = user.tokenBalance;
            const result = user.processTaps(taps);
            if (!result.success) {
                await TapController.logUserAction(userId, sessionId, req, 'tap', {
                    success: false,
                    error: result.message,
                    processingTime: Date.now() - startTime
                }, {
                    tapsCount: taps,
                    levelBefore,
                    balanceBefore,
                    balanceAfter: user.tokenBalance
                });
                return res.status(400).json({
                    success: false,
                    message: result.message,
                    data: {
                        dailyTapsLeft: user.dailyTapsLeft,
                        totalTaps: user.totalTaps,
                        level: user.level
                    }
                });
            }
            await user.save();
            await Transaction_1.default.create({
                userId,
                type: 'tap',
                amount: result.earnedTokens,
                gameData: {
                    tapsEarned: taps,
                    levelMultiplier: user.calculateLevelMultiplier(),
                    levelBefore,
                    levelAfter: user.level
                },
                balanceBefore,
                balanceAfter: user.tokenBalance,
                status: 'completed',
                timestamp: new Date()
            });
            await TapController.logUserAction(userId, sessionId, req, 'tap', {
                success: true,
                processingTime: Date.now() - startTime
            }, {
                tapsCount: taps,
                levelBefore,
                levelAfter: user.level,
                tokensEarned: result.earnedTokens,
                balanceBefore,
                balanceAfter: user.tokenBalance
            });
            await TapController.updateSessionActivity(sessionId, userId, {
                tapsPerformed: taps,
                tokensEarned: result.earnedTokens,
                levelsGained: result.newLevel ? 1 : 0
            });
            res.status(200).json({
                success: true,
                message: 'Taps processed successfully',
                data: {
                    tapsProcessed: taps,
                    tokensEarned: result.earnedTokens,
                    newLevel: result.newLevel,
                    levelMultiplier: user.calculateLevelMultiplier(),
                    userStats: {
                        level: user.level,
                        totalTaps: user.totalTaps,
                        dailyTapsLeft: user.dailyTapsLeft,
                        tokenBalance: user.tokenBalance,
                        tapsToNextLevel: user.getTapsRequiredForNextLevel()
                    }
                }
            });
        }
        catch (error) {
            console.error('Tap processing error:', error);
            await TapController.logUserAction(req.user.userId, sessionId, req, 'tap', {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
                processingTime: Date.now() - startTime
            });
            res.status(500).json({
                success: false,
                message: 'Server error during tap processing',
                error: 'server_error'
            });
        }
    }
    static async getGameStatus(req, res) {
        try {
            const userId = req.user.userId;
            const user = await User_1.default.findById(userId);
            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }
            user.resetDailyLimits();
            await user.save();
            res.status(200).json({
                success: true,
                data: {
                    user: {
                        walletAddress: user.walletAddress,
                        level: user.level,
                        totalTaps: user.totalTaps,
                        dailyTapsLeft: user.dailyTapsLeft,
                        tokenBalance: user.tokenBalance,
                        stakedAmount: user.stakedAmount,
                        referralCount: user.referralCount
                    },
                    gameStats: {
                        levelMultiplier: user.calculateLevelMultiplier(),
                        tapsToNextLevel: user.getTapsRequiredForNextLevel(),
                        canWithdraw: user.canWithdraw(),
                        dailyResetTime: user.lastResetTime
                    }
                }
            });
        }
        catch (error) {
            console.error('Get game status error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching game status'
            });
        }
    }
    static async getLeaderboard(req, res) {
        try {
            const { period = 'all', limit = 10 } = req.query;
            let matchCondition = {};
            if (period === 'daily') {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                matchCondition = { lastResetTime: { $gte: today } };
            }
            else if (period === 'weekly') {
                const weekAgo = new Date();
                weekAgo.setDate(weekAgo.getDate() - 7);
                matchCondition = { lastResetTime: { $gte: weekAgo } };
            }
            const leaderboard = await User_1.default.find(matchCondition)
                .select('walletAddress level totalTaps tokenBalance')
                .sort({ totalTaps: -1, level: -1 })
                .limit(Number(limit))
                .lean();
            const formattedLeaderboard = leaderboard.map((user, index) => ({
                rank: index + 1,
                walletAddress: `${user.walletAddress.slice(0, 6)}...${user.walletAddress.slice(-4)}`,
                level: user.level,
                totalTaps: user.totalTaps,
                tokenBalance: user.tokenBalance
            }));
            res.status(200).json({
                success: true,
                data: {
                    leaderboard: formattedLeaderboard,
                    period,
                    total: leaderboard.length
                }
            });
        }
        catch (error) {
            console.error('Leaderboard error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching leaderboard'
            });
        }
    }
    static async getTapHistory(req, res) {
        try {
            const userId = req.user.userId;
            const { page = 1, limit = 20 } = req.query;
            const skip = (Number(page) - 1) * Number(limit);
            const tapHistory = await Transaction_1.default.find({
                userId,
                type: 'tap'
            })
                .sort({ timestamp: -1 })
                .skip(skip)
                .limit(Number(limit))
                .lean();
            const total = await Transaction_1.default.countDocuments({
                userId,
                type: 'tap'
            });
            res.status(200).json({
                success: true,
                data: {
                    history: tapHistory,
                    pagination: {
                        page: Number(page),
                        limit: Number(limit),
                        total,
                        pages: Math.ceil(total / Number(limit))
                    }
                }
            });
        }
        catch (error) {
            console.error('Tap history error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching tap history'
            });
        }
    }
    static async logUserAction(userId, sessionId, req, action, result, gameData) {
        try {
            await Analytics_1.UserAction.create({
                userId,
                sessionId,
                action,
                timestamp: new Date(),
                ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
                userAgent: req.get('User-Agent') || 'unknown',
                gameData,
                result,
                metadata: {
                    deviceType: req.get('X-Device-Type'),
                    browserName: req.get('X-Browser-Name'),
                    osName: req.get('X-OS-Name'),
                    screenResolution: req.get('X-Screen-Resolution'),
                    timezone: req.get('X-Timezone'),
                    referrer: req.get('Referer'),
                    pageUrl: req.get('X-Page-URL')
                }
            });
        }
        catch (error) {
            console.error('Failed to log user action:', error);
        }
    }
    static async updateSessionActivity(sessionId, userId, activity) {
        try {
            await Analytics_1.Session.findOneAndUpdate({ sessionId, userId }, {
                $inc: {
                    actions: 1,
                    'gameActivity.tapsPerformed': activity.tapsPerformed || 0,
                    'gameActivity.tokensEarned': activity.tokensEarned || 0,
                    'gameActivity.levelsGained': activity.levelsGained || 0
                },
                $set: {
                    isActive: true
                }
            }, { upsert: true });
        }
        catch (error) {
            console.error('Failed to update session activity:', error);
        }
    }
}
exports.TapController = TapController;
exports.default = TapController;
//# sourceMappingURL=tap.js.map