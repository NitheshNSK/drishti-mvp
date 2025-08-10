"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StakingController = void 0;
const User_1 = __importDefault(require("../models/User"));
const StakingPool_1 = __importDefault(require("../models/StakingPool"));
const Transaction_1 = __importDefault(require("../models/Transaction"));
const Settings_1 = __importDefault(require("../models/Settings"));
const Analytics_1 = require("../models/Analytics");
const uuid_1 = require("uuid");
class StakingController {
    static async getStakingPools(req, res) {
        try {
            const dynamicAPYs = await Promise.all([
                Settings_1.default.getSetting('starter_pool_apy'),
                Settings_1.default.getSetting('growth_pool_apy'),
                Settings_1.default.getSetting('power_pool_apy'),
                Settings_1.default.getSetting('vip_pool_apy')
            ]);
            const pools = StakingController.stakingConfigs.map((config, index) => ({
                ...config,
                apy: dynamicAPYs[index] || config.apy,
                isActive: true
            }));
            res.status(200).json({
                success: true,
                data: {
                    pools,
                    totalPools: pools.length,
                    info: {
                        description: 'Database-level staking pools with different risk/reward profiles',
                        rewardsCalculation: 'APY calculated daily and compounded',
                        earlyWithdrawal: 'Allowed with 50% penalty on rewards'
                    }
                },
                message: 'Staking pools retrieved successfully'
            });
        }
        catch (error) {
            console.error('Get staking pools error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching staking pools'
            });
        }
    }
    static async joinStakingPool(req, res) {
        const startTime = Date.now();
        const sessionId = req.headers['x-session-id'] || (0, uuid_1.v4)();
        try {
            const { poolType, amount } = req.body;
            const userId = req.user.userId;
            const validation = StakingController.validateStakeRequest(poolType, amount);
            if (!validation.valid) {
                await StakingController.logUserAction(userId, sessionId, req, 'stake_attempt', {
                    success: false,
                    error: validation.message,
                    processingTime: Date.now() - startTime
                });
                return res.status(400).json({
                    success: false,
                    message: validation.message,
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
            const poolConfig = StakingController.stakingConfigs.find(p => p.poolType === poolType);
            if (!poolConfig) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid pool type'
                });
            }
            if (user.level < poolConfig.minLevel) {
                return res.status(400).json({
                    success: false,
                    message: `Minimum level ${poolConfig.minLevel} required for ${poolType} pool`,
                    data: {
                        currentLevel: user.level,
                        requiredLevel: poolConfig.minLevel
                    }
                });
            }
            if (amount < poolConfig.minStakeAmount || amount > poolConfig.maxStakeAmount) {
                return res.status(400).json({
                    success: false,
                    message: `Stake amount must be between ${poolConfig.minStakeAmount} and ${poolConfig.maxStakeAmount} $DRISHTI`,
                    data: {
                        minAmount: poolConfig.minStakeAmount,
                        maxAmount: poolConfig.maxStakeAmount
                    }
                });
            }
            if (user.tokenBalance < amount) {
                return res.status(400).json({
                    success: false,
                    message: 'Insufficient token balance',
                    data: {
                        tokenBalance: user.tokenBalance,
                        requiredAmount: amount
                    }
                });
            }
            const existingStake = await StakingPool_1.default.findOne({
                userId,
                poolType,
                status: 'active'
            });
            if (existingStake) {
                return res.status(400).json({
                    success: false,
                    message: `You already have an active stake in the ${poolType} pool`,
                    data: {
                        existingStake: {
                            amount: existingStake.stakedAmount,
                            startDate: existingStake.stakeStart,
                            endDate: existingStake.stakeEnd
                        }
                    }
                });
            }
            const dynamicAPY = await Settings_1.default.getSetting(`${poolType}_pool_apy`) || poolConfig.apy;
            const stakeStart = new Date();
            const stakeEnd = new Date();
            stakeEnd.setDate(stakeStart.getDate() + poolConfig.lockPeriod);
            const balanceBefore = user.tokenBalance;
            const stakingPool = await StakingPool_1.default.create({
                userId,
                poolType,
                stakedAmount: amount,
                apy: dynamicAPY,
                lockPeriod: poolConfig.lockPeriod,
                stakeStart,
                stakeEnd,
                rewardsEarned: 0,
                status: 'active'
            });
            user.tokenBalance -= amount;
            user.stakedAmount += amount;
            await user.save();
            await Transaction_1.default.create({
                userId,
                type: 'stake',
                amount: -amount,
                gameData: {
                    poolType,
                    stakingPoolId: stakingPool._id,
                    apy: dynamicAPY,
                    lockPeriod: poolConfig.lockPeriod,
                    stakeEnd: stakeEnd.toISOString()
                },
                balanceBefore,
                balanceAfter: user.tokenBalance,
                status: 'completed',
                timestamp: new Date()
            });
            await StakingController.logUserAction(userId, sessionId, req, 'stake', {
                success: true,
                processingTime: Date.now() - startTime
            }, {
                poolType,
                stakedAmount: amount,
                apy: dynamicAPY,
                lockPeriod: poolConfig.lockPeriod,
                balanceBefore,
                balanceAfter: user.tokenBalance
            });
            await StakingController.updateSessionActivity(sessionId, userId, {
                stakingActivity: {
                    poolsJoined: 1,
                    tokensStaked: amount
                }
            });
            res.status(200).json({
                success: true,
                message: `Successfully joined ${poolType} staking pool!`,
                data: {
                    stakingPool: {
                        id: stakingPool._id,
                        poolType: stakingPool.poolType,
                        stakedAmount: stakingPool.stakedAmount,
                        apy: stakingPool.apy,
                        lockPeriod: stakingPool.lockPeriod,
                        stakeStart: stakingPool.stakeStart,
                        stakeEnd: stakingPool.stakeEnd,
                        estimatedRewards: StakingController.calculateEstimatedRewards(amount, dynamicAPY, poolConfig.lockPeriod)
                    },
                    userStats: {
                        tokenBalance: user.tokenBalance,
                        stakedAmount: user.stakedAmount,
                        totalStakingPools: await StakingPool_1.default.countDocuments({ userId, status: 'active' })
                    }
                }
            });
        }
        catch (error) {
            console.error('Join staking pool error:', error);
            await StakingController.logUserAction(req.user.userId, sessionId, req, 'stake', {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
                processingTime: Date.now() - startTime
            });
            res.status(500).json({
                success: false,
                message: 'Server error joining staking pool',
                error: 'server_error'
            });
        }
    }
    static async getUserStakingPositions(req, res) {
        try {
            const userId = req.user.userId;
            const { status = 'active' } = req.query;
            const positions = await StakingPool_1.default.find({
                userId,
                ...(status !== 'all' && { status })
            }).sort({ createdAt: -1 });
            const positionsWithRewards = await Promise.all(positions.map(async (position) => {
                const currentRewards = StakingController.calculateCurrentRewards(position.stakedAmount, position.apy, position.stakeStart, new Date(), position.lockPeriod);
                return {
                    ...position.toObject(),
                    currentRewards,
                    timeRemaining: StakingController.calculateTimeRemaining(position.stakeEnd),
                    canWithdraw: position.status === 'active' && new Date() >= position.stakeEnd,
                    earlyWithdrawalPenalty: position.status === 'active' && new Date() < position.stakeEnd ? 0.5 : 0
                };
            }));
            const totalStaked = positions.reduce((sum, pos) => sum + pos.stakedAmount, 0);
            const totalRewards = positionsWithRewards.reduce((sum, pos) => sum + pos.currentRewards, 0);
            res.status(200).json({
                success: true,
                data: {
                    positions: positionsWithRewards,
                    summary: {
                        totalPositions: positions.length,
                        totalStaked,
                        totalRewards,
                        activePositions: positions.filter(p => p.status === 'active').length
                    }
                },
                message: 'Staking positions retrieved successfully'
            });
        }
        catch (error) {
            console.error('Get staking positions error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching staking positions'
            });
        }
    }
    static async withdrawFromStaking(req, res) {
        const startTime = Date.now();
        const sessionId = req.headers['x-session-id'] || (0, uuid_1.v4)();
        try {
            const { stakingPoolId, isEarlyWithdrawal = false } = req.body;
            const userId = req.user.userId;
            if (!stakingPoolId) {
                return res.status(400).json({
                    success: false,
                    message: 'Staking pool ID is required'
                });
            }
            const stakingPool = await StakingPool_1.default.findOne({
                _id: stakingPoolId,
                userId,
                status: 'active'
            });
            if (!stakingPool) {
                return res.status(404).json({
                    success: false,
                    message: 'Active staking pool not found'
                });
            }
            const user = await User_1.default.findById(userId);
            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }
            const now = new Date();
            const isEarly = now < stakingPool.stakeEnd;
            if (isEarly && !isEarlyWithdrawal) {
                return res.status(400).json({
                    success: false,
                    message: 'Staking period not complete. Use early withdrawal if needed.',
                    data: {
                        stakeEnd: stakingPool.stakeEnd,
                        timeRemaining: StakingController.calculateTimeRemaining(stakingPool.stakeEnd),
                        earlyWithdrawalPenalty: '50% of rewards'
                    }
                });
            }
            const totalRewards = StakingController.calculateCurrentRewards(stakingPool.stakedAmount, stakingPool.apy, stakingPool.stakeStart, now, stakingPool.lockPeriod);
            const penaltyRate = isEarly ? 0.5 : 0;
            const penalty = totalRewards * penaltyRate;
            const finalRewards = totalRewards - penalty;
            const totalWithdrawal = stakingPool.stakedAmount + finalRewards;
            const balanceBefore = user.tokenBalance;
            stakingPool.status = isEarly ? 'early_withdrawal' : 'completed';
            stakingPool.rewardsEarned = finalRewards;
            await stakingPool.save();
            user.tokenBalance += totalWithdrawal;
            user.stakedAmount -= stakingPool.stakedAmount;
            await user.save();
            await Transaction_1.default.create({
                userId,
                type: 'unstake',
                amount: totalWithdrawal,
                gameData: {
                    poolType: stakingPool.poolType,
                    stakingPoolId: stakingPool._id,
                    principalAmount: stakingPool.stakedAmount,
                    rewardsEarned: finalRewards,
                    penalty: penalty,
                    isEarlyWithdrawal: isEarly,
                    stakingDuration: Math.floor((now.getTime() - stakingPool.stakeStart.getTime()) / (1000 * 60 * 60 * 24))
                },
                balanceBefore,
                balanceAfter: user.tokenBalance,
                status: 'completed',
                timestamp: new Date()
            });
            await StakingController.logUserAction(userId, sessionId, req, 'unstake', {
                success: true,
                processingTime: Date.now() - startTime
            }, {
                poolType: stakingPool.poolType,
                principalAmount: stakingPool.stakedAmount,
                rewardsEarned: finalRewards,
                penalty,
                isEarlyWithdrawal: isEarly,
                balanceBefore,
                balanceAfter: user.tokenBalance
            });
            res.status(200).json({
                success: true,
                message: `Successfully withdrew from ${stakingPool.poolType} pool!`,
                data: {
                    withdrawal: {
                        principalAmount: stakingPool.stakedAmount,
                        rewardsEarned: finalRewards,
                        penalty,
                        totalWithdrawn: totalWithdrawal,
                        isEarlyWithdrawal: isEarly
                    },
                    userStats: {
                        tokenBalance: user.tokenBalance,
                        stakedAmount: user.stakedAmount
                    }
                }
            });
        }
        catch (error) {
            console.error('Withdraw from staking error:', error);
            await StakingController.logUserAction(req.user.userId, sessionId, req, 'unstake', {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
                processingTime: Date.now() - startTime
            });
            res.status(500).json({
                success: false,
                message: 'Server error during withdrawal',
                error: 'server_error'
            });
        }
    }
    static async getStakingAnalytics(req, res) {
        try {
            const { period = 'all' } = req.query;
            let matchCondition = {};
            if (period === 'daily') {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                matchCondition.createdAt = { $gte: today };
            }
            else if (period === 'weekly') {
                const weekAgo = new Date();
                weekAgo.setDate(weekAgo.getDate() - 7);
                matchCondition.createdAt = { $gte: weekAgo };
            }
            const totalStaked = await StakingPool_1.default.aggregate([
                { $match: { status: 'active' } },
                { $group: { _id: null, total: { $sum: '$stakedAmount' } } }
            ]);
            const poolStats = await StakingPool_1.default.aggregate([
                { $match: matchCondition },
                {
                    $group: {
                        _id: '$poolType',
                        totalStaked: { $sum: '$stakedAmount' },
                        count: { $sum: 1 },
                        avgStake: { $avg: '$stakedAmount' },
                        avgAPY: { $avg: '$apy' }
                    }
                }
            ]);
            const statusStats = await StakingPool_1.default.aggregate([
                { $match: matchCondition },
                {
                    $group: {
                        _id: '$status',
                        count: { $sum: 1 },
                        totalAmount: { $sum: '$stakedAmount' }
                    }
                }
            ]);
            res.status(200).json({
                success: true,
                data: {
                    period,
                    overview: {
                        totalActiveStaked: totalStaked[0]?.total || 0,
                        totalPools: StakingController.stakingConfigs.length,
                        activePositions: await StakingPool_1.default.countDocuments({ status: 'active' })
                    },
                    poolBreakdown: poolStats,
                    statusBreakdown: statusStats,
                    generatedAt: new Date().toISOString()
                },
                message: 'Staking analytics retrieved successfully'
            });
        }
        catch (error) {
            console.error('Get staking analytics error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching staking analytics'
            });
        }
    }
    static async joinStakingPoolViaSocket(user, poolType, amount) {
        const userId = user.userId;
        const validation = StakingController.validateStakeRequest(poolType, amount);
        if (!validation.valid) {
            throw new Error(validation.message);
        }
        const dbUser = await User_1.default.findById(userId);
        if (!dbUser) {
            throw new Error('User not found');
        }
        const poolConfig = StakingController.stakingConfigs.find(p => p.poolType === poolType);
        if (!poolConfig) {
            throw new Error('Invalid pool type');
        }
        if (dbUser.level < poolConfig.minLevel) {
            throw new Error(`Minimum level ${poolConfig.minLevel} required for ${poolType} pool`);
        }
        if (amount < poolConfig.minStakeAmount || amount > poolConfig.maxStakeAmount) {
            throw new Error(`Stake amount must be between ${poolConfig.minStakeAmount} and ${poolConfig.maxStakeAmount} $DRISHTI`);
        }
        if (dbUser.tokenBalance < amount) {
            throw new Error('Insufficient token balance');
        }
        const existingStake = await StakingPool_1.default.findOne({
            userId,
            poolType,
            status: 'active'
        });
        if (existingStake) {
            throw new Error(`You already have an active stake in the ${poolType} pool`);
        }
        const dynamicAPY = await Settings_1.default.getSetting(`${poolType}_pool_apy`) || poolConfig.apy;
        const stakeStart = new Date();
        const stakeEnd = new Date();
        stakeEnd.setDate(stakeStart.getDate() + poolConfig.lockPeriod);
        const balanceBefore = dbUser.tokenBalance;
        const stakingPool = await StakingPool_1.default.create({
            userId,
            poolType,
            stakedAmount: amount,
            apy: dynamicAPY,
            lockPeriod: poolConfig.lockPeriod,
            stakeStart,
            stakeEnd,
            rewardsEarned: 0,
            status: 'active'
        });
        dbUser.tokenBalance -= amount;
        dbUser.stakedAmount += amount;
        await dbUser.save();
        await Transaction_1.default.create({
            userId,
            type: 'stake',
            amount: -amount,
            gameData: {
                poolType,
                stakingPoolId: stakingPool._id,
                apy: dynamicAPY,
                lockPeriod: poolConfig.lockPeriod,
                stakeEnd: stakeEnd.toISOString()
            },
            balanceBefore,
            balanceAfter: dbUser.tokenBalance,
            status: 'completed',
            timestamp: new Date()
        });
        return {
            stakingPool: {
                id: stakingPool._id,
                poolType: stakingPool.poolType,
                stakedAmount: stakingPool.stakedAmount,
                apy: stakingPool.apy,
                lockPeriod: stakingPool.lockPeriod,
                stakeStart: stakingPool.stakeStart,
                stakeEnd: stakingPool.stakeEnd,
                estimatedRewards: StakingController.calculateEstimatedRewards(amount, dynamicAPY, poolConfig.lockPeriod)
            },
            userStats: {
                tokenBalance: dbUser.tokenBalance,
                stakedAmount: dbUser.stakedAmount,
                totalStakingPools: await StakingPool_1.default.countDocuments({ userId, status: 'active' })
            }
        };
    }
    static async withdrawFromStakingViaSocket(user, stakingPoolId, isEarlyWithdrawal = false) {
        const userId = user.userId;
        if (!stakingPoolId) {
            throw new Error('Staking pool ID is required');
        }
        const stakingPool = await StakingPool_1.default.findOne({
            _id: stakingPoolId,
            userId,
            status: 'active'
        });
        if (!stakingPool) {
            throw new Error('Active staking pool not found');
        }
        const dbUser = await User_1.default.findById(userId);
        if (!dbUser) {
            throw new Error('User not found');
        }
        const now = new Date();
        const isEarly = now < stakingPool.stakeEnd;
        if (isEarly && !isEarlyWithdrawal) {
            throw new Error('Staking period not complete. Use early withdrawal if needed.');
        }
        const totalRewards = StakingController.calculateCurrentRewards(stakingPool.stakedAmount, stakingPool.apy, stakingPool.stakeStart, now, stakingPool.lockPeriod);
        const penaltyRate = isEarly ? 0.5 : 0;
        const penalty = totalRewards * penaltyRate;
        const finalRewards = totalRewards - penalty;
        const totalWithdrawal = stakingPool.stakedAmount + finalRewards;
        const balanceBefore = dbUser.tokenBalance;
        stakingPool.status = isEarly ? 'early_withdrawal' : 'completed';
        stakingPool.rewardsEarned = finalRewards;
        await stakingPool.save();
        dbUser.tokenBalance += totalWithdrawal;
        dbUser.stakedAmount -= stakingPool.stakedAmount;
        await dbUser.save();
        await Transaction_1.default.create({
            userId,
            type: 'unstake',
            amount: totalWithdrawal,
            gameData: {
                poolType: stakingPool.poolType,
                stakingPoolId: stakingPool._id,
                principalAmount: stakingPool.stakedAmount,
                rewardsEarned: finalRewards,
                penalty: penalty,
                isEarlyWithdrawal: isEarly,
                stakingDuration: Math.floor((now.getTime() - stakingPool.stakeStart.getTime()) / (1000 * 60 * 60 * 24))
            },
            balanceBefore,
            balanceAfter: dbUser.tokenBalance,
            status: 'completed',
            timestamp: new Date()
        });
        return {
            withdrawal: {
                principalAmount: stakingPool.stakedAmount,
                rewardsEarned: finalRewards,
                penalty,
                totalWithdrawn: totalWithdrawal,
                isEarlyWithdrawal: isEarly
            },
            userStats: {
                tokenBalance: dbUser.tokenBalance,
                stakedAmount: dbUser.stakedAmount
            }
        };
    }
    static async getUserStakingPositionsViaSocket(user) {
        const userId = user.userId;
        const positions = await StakingPool_1.default.find({
            userId,
            status: { $in: ['active', 'completed', 'early_withdrawal'] }
        }).sort({ createdAt: -1 });
        const positionsWithRewards = await Promise.all(positions.map(async (position) => {
            const currentRewards = StakingController.calculateCurrentRewards(position.stakedAmount, position.apy, position.stakeStart, new Date(), position.lockPeriod);
            return {
                ...position.toObject(),
                currentRewards,
                timeRemaining: StakingController.calculateTimeRemaining(position.stakeEnd),
                canWithdraw: position.status === 'active' && new Date() >= position.stakeEnd,
                earlyWithdrawalPenalty: position.status === 'active' && new Date() < position.stakeEnd ? 0.5 : 0
            };
        }));
        return positionsWithRewards;
    }
    static validateStakeRequest(poolType, amount) {
        const validPoolTypes = ['starter', 'growth', 'power', 'vip'];
        if (!poolType || !validPoolTypes.includes(poolType)) {
            return { valid: false, message: 'Invalid pool type. Must be one of: starter, growth, power, vip' };
        }
        if (!amount || typeof amount !== 'number' || amount <= 0) {
            return { valid: false, message: 'Invalid stake amount' };
        }
        return { valid: true };
    }
    static calculateEstimatedRewards(amount, apy, lockPeriodDays) {
        const annualReward = amount * (apy / 100);
        const dailyReward = annualReward / 365;
        return dailyReward * lockPeriodDays;
    }
    static calculateCurrentRewards(stakedAmount, apy, stakeStart, currentDate, lockPeriodDays) {
        const daysElapsed = Math.floor((currentDate.getTime() - stakeStart.getTime()) / (1000 * 60 * 60 * 24));
        const maxDays = Math.min(daysElapsed, lockPeriodDays);
        const annualReward = stakedAmount * (apy / 100);
        const dailyReward = annualReward / 365;
        return dailyReward * maxDays;
    }
    static calculateTimeRemaining(endDate) {
        const now = new Date();
        const diff = endDate.getTime() - now.getTime();
        if (diff <= 0) {
            return { days: 0, hours: 0, minutes: 0 };
        }
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        return { days, hours, minutes };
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
                    actions: 1
                },
                $set: {
                    isActive: true,
                    'gameActivity.stakingActivity': activity.stakingActivity
                }
            }, { upsert: true });
        }
        catch (error) {
            console.error('Failed to update session activity:', error);
        }
    }
}
exports.StakingController = StakingController;
StakingController.stakingConfigs = [
    {
        poolType: 'starter',
        apy: 2,
        lockPeriod: 7,
        minLevel: 1,
        minStakeAmount: 100,
        maxStakeAmount: 1000,
        description: 'Perfect for beginners - Low risk, steady returns'
    },
    {
        poolType: 'growth',
        apy: 5,
        lockPeriod: 14,
        minLevel: 5,
        minStakeAmount: 500,
        maxStakeAmount: 5000,
        description: 'Moderate risk with better rewards'
    },
    {
        poolType: 'power',
        apy: 10,
        lockPeriod: 30,
        minLevel: 10,
        minStakeAmount: 1000,
        maxStakeAmount: 10000,
        description: 'High-yield staking for experienced users'
    },
    {
        poolType: 'vip',
        apy: 15,
        lockPeriod: 60,
        minLevel: 20,
        minStakeAmount: 5000,
        maxStakeAmount: 50000,
        description: 'Exclusive high-return pool for VIP members'
    }
];
exports.default = StakingController;
//# sourceMappingURL=staking.js.map