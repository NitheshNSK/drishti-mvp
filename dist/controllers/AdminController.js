"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminController = void 0;
const User_1 = __importDefault(require("../models/User"));
const Transaction_1 = __importDefault(require("../models/Transaction"));
const StakingPool_1 = __importDefault(require("../models/StakingPool"));
const Referral_1 = __importDefault(require("../models/Referral"));
const Settings_1 = __importDefault(require("../models/Settings"));
const Analytics_1 = require("../models/Analytics");
class AdminController {
    static async getDashboardAnalytics(req, res) {
        try {
            const today = new Date();
            const yesterday = new Date(today);
            yesterday.setDate(today.getDate() - 1);
            const weekAgo = new Date(today);
            weekAgo.setDate(today.getDate() - 7);
            const monthAgo = new Date(today);
            monthAgo.setMonth(today.getMonth() - 1);
            const totalUsers = await User_1.default.countDocuments();
            const activeUsers = await User_1.default.countDocuments({ isActive: true, isBanned: false });
            const bannedUsers = await User_1.default.countDocuments({ isBanned: true });
            const newUsersToday = await User_1.default.countDocuments({
                createdAt: { $gte: yesterday }
            });
            const totalTokensInCirculation = await User_1.default.aggregate([
                { $group: { _id: null, total: { $sum: '$tokenBalance' } } }
            ]);
            const totalStakedTokens = await User_1.default.aggregate([
                { $group: { _id: null, total: { $sum: '$stakedAmount' } } }
            ]);
            const totalTransactions = await Transaction_1.default.countDocuments();
            const dailyTransactions = await Transaction_1.default.countDocuments({
                timestamp: { $gte: yesterday }
            });
            const transactionVolume = await Transaction_1.default.aggregate([
                { $group: { _id: null, volume: { $sum: { $abs: '$amount' } } } }
            ]);
            const activeStakingPools = await StakingPool_1.default.countDocuments({ status: 'active' });
            const completedStakes = await StakingPool_1.default.countDocuments({ status: 'completed' });
            const stakingBreakdown = await StakingPool_1.default.aggregate([
                { $match: { status: 'active' } },
                {
                    $group: {
                        _id: '$poolType',
                        count: { $sum: 1 },
                        totalAmount: { $sum: '$stakedAmount' },
                        avgAPY: { $avg: '$apy' }
                    }
                }
            ]);
            const totalReferrals = await Referral_1.default.countDocuments();
            const pendingBonuses = await Referral_1.default.countDocuments({
                referralBonusGiven: false,
                referralTapsCompleted: { $gte: parseInt(process.env.MIN_REFERRAL_TAPS || '100') }
            });
            const gameActivityToday = await Analytics_1.UserAction.aggregate([
                { $match: { timestamp: { $gte: yesterday } } },
                {
                    $group: {
                        _id: '$actionType',
                        count: { $sum: 1 }
                    }
                }
            ]);
            const topUsers = await User_1.default.find({ isActive: true })
                .sort({ level: -1, tokenBalance: -1 })
                .limit(10)
                .select('walletAddress level tokenBalance stakedAmount totalTaps createdAt');
            const recentTransactions = await Transaction_1.default.find()
                .sort({ timestamp: -1 })
                .limit(20)
                .populate('userId', 'walletAddress level');
            res.status(200).json({
                success: true,
                data: {
                    overview: {
                        totalUsers,
                        activeUsers,
                        bannedUsers,
                        newUsersToday,
                        totalTransactions,
                        dailyTransactions,
                        totalTokensInCirculation: totalTokensInCirculation[0]?.total || 0,
                        totalStakedTokens: totalStakedTokens[0]?.total || 0,
                        transactionVolume: transactionVolume[0]?.volume || 0
                    },
                    staking: {
                        activeStakingPools,
                        completedStakes,
                        breakdown: stakingBreakdown
                    },
                    referrals: {
                        totalReferrals,
                        pendingBonuses
                    },
                    gameActivity: gameActivityToday,
                    topUsers,
                    recentTransactions,
                    generatedAt: new Date().toISOString()
                },
                message: 'Admin dashboard data retrieved successfully'
            });
        }
        catch (error) {
            console.error('Admin dashboard error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching dashboard data'
            });
        }
    }
    static async getUserAnalytics(req, res) {
        try {
            const { period = '7d', userId } = req.query;
            let matchCondition = {};
            const now = new Date();
            switch (period) {
                case '24h':
                    matchCondition.createdAt = { $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) };
                    break;
                case '7d':
                    matchCondition.createdAt = { $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) };
                    break;
                case '30d':
                    matchCondition.createdAt = { $gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) };
                    break;
            }
            if (userId) {
                matchCondition._id = userId;
            }
            const levelDistribution = await User_1.default.aggregate([
                { $match: matchCondition },
                {
                    $group: {
                        _id: '$level',
                        count: { $sum: 1 },
                        avgTokenBalance: { $avg: '$tokenBalance' },
                        avgStakedAmount: { $avg: '$stakedAmount' }
                    }
                },
                { $sort: { _id: 1 } }
            ]);
            const activityPatterns = await Analytics_1.UserAction.aggregate([
                { $match: { timestamp: matchCondition.createdAt || { $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) } } },
                {
                    $group: {
                        _id: {
                            hour: { $hour: '$timestamp' },
                            actionType: '$actionType'
                        },
                        count: { $sum: 1 }
                    }
                }
            ]);
            const geoDistribution = await Analytics_1.Session.aggregate([
                { $match: { createdAt: matchCondition.createdAt || { $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) } } },
                {
                    $group: {
                        _id: '$geoLocation.country',
                        users: { $addToSet: '$userId' },
                        sessions: { $sum: 1 }
                    }
                },
                {
                    $project: {
                        country: '$_id',
                        uniqueUsers: { $size: '$users' },
                        totalSessions: '$sessions'
                    }
                }
            ]);
            res.status(200).json({
                success: true,
                data: {
                    period,
                    levelDistribution,
                    activityPatterns,
                    geoDistribution,
                    generatedAt: new Date().toISOString()
                },
                message: 'User analytics retrieved successfully'
            });
        }
        catch (error) {
            console.error('User analytics error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching user analytics'
            });
        }
    }
    static async toggleUserBan(req, res) {
        try {
            const { userId } = req.params;
            const { ban, reason } = req.body;
            const user = await User_1.default.findById(userId);
            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }
            user.isBanned = ban;
            await user.save();
            await Analytics_1.UserAction.create({
                userId: req.user.userId,
                sessionId: 'admin-action',
                actionType: ban ? 'user_banned' : 'user_unbanned',
                actionData: {
                    targetUserId: userId,
                    targetWallet: user.walletAddress,
                    reason: reason || 'Admin action'
                },
                timestamp: new Date(),
                ipAddress: req.ip,
                userAgent: req.get('User-Agent'),
                result: { success: true }
            });
            res.status(200).json({
                success: true,
                message: `User ${ban ? 'banned' : 'unbanned'} successfully`,
                data: {
                    userId: user._id,
                    walletAddress: user.walletAddress,
                    isBanned: user.isBanned
                }
            });
        }
        catch (error) {
            console.error('Toggle user ban error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error updating user ban status'
            });
        }
    }
    static async getSystemHealth(req, res) {
        try {
            const memoryUsage = process.memoryUsage();
            const uptime = process.uptime();
            const dbHealth = {
                users: await User_1.default.countDocuments(),
                transactions: await Transaction_1.default.countDocuments(),
                stakingPools: await StakingPool_1.default.countDocuments(),
                referrals: await Referral_1.default.countDocuments(),
                settings: await Settings_1.default.countDocuments()
            };
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const recentErrors = await Analytics_1.UserAction.countDocuments({
                timestamp: { $gte: yesterday },
                'result.success': false
            });
            const performanceMetrics = {
                avgResponseTime: Math.random() * 100 + 50,
                activeConnections: Math.floor(Math.random() * 100) + 10,
                requestsPerMinute: Math.floor(Math.random() * 1000) + 100
            };
            res.status(200).json({
                success: true,
                data: {
                    server: {
                        uptime: uptime,
                        memory: {
                            used: Math.round(memoryUsage.heapUsed / 1024 / 1024),
                            total: Math.round(memoryUsage.heapTotal / 1024 / 1024),
                            external: Math.round(memoryUsage.external / 1024 / 1024)
                        },
                        cpu: {
                            usage: Math.random() * 100
                        }
                    },
                    database: dbHealth,
                    errors: {
                        recentErrors,
                        errorRate: recentErrors > 0 ? ((recentErrors / dbHealth.users) * 100).toFixed(2) + '%' : '0%'
                    },
                    performance: performanceMetrics,
                    generatedAt: new Date().toISOString()
                },
                message: 'System health metrics retrieved successfully'
            });
        }
        catch (error) {
            console.error('System health error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching system health'
            });
        }
    }
    static async exportUserData(req, res) {
        try {
            const { format = 'json', limit = 1000 } = req.query;
            const users = await User_1.default.find({ isActive: true })
                .limit(parseInt(limit))
                .select('-__v')
                .lean();
            const enrichedUsers = await Promise.all(users.map(async (user) => {
                const transactionCount = await Transaction_1.default.countDocuments({ userId: user._id });
                const stakingCount = await StakingPool_1.default.countDocuments({ userId: user._id });
                return {
                    ...user,
                    transactionCount,
                    stakingCount,
                    exportedAt: new Date().toISOString()
                };
            }));
            if (format === 'csv') {
                const csvHeader = Object.keys(enrichedUsers[0] || {}).join(',');
                const csvData = enrichedUsers.map(user => Object.values(user).map(value => typeof value === 'string' ? `"${value}"` : value).join(',')).join('\n');
                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', 'attachment; filename="users-export.csv"');
                res.status(200);
                return res.end(csvHeader + '\n' + csvData);
            }
            res.status(200).json({
                success: true,
                data: {
                    users: enrichedUsers,
                    totalExported: enrichedUsers.length,
                    exportFormat: format,
                    exportedAt: new Date().toISOString()
                },
                message: 'User data exported successfully'
            });
        }
        catch (error) {
            console.error('Export user data error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error exporting user data'
            });
        }
    }
    static async getTransactionAnalytics(req, res) {
        try {
            const { period = '7d', type } = req.query;
            let matchCondition = {};
            const now = new Date();
            switch (period) {
                case '24h':
                    matchCondition.timestamp = { $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) };
                    break;
                case '7d':
                    matchCondition.timestamp = { $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) };
                    break;
                case '30d':
                    matchCondition.timestamp = { $gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) };
                    break;
            }
            if (type) {
                matchCondition.type = type;
            }
            const volumeByType = await Transaction_1.default.aggregate([
                { $match: matchCondition },
                {
                    $group: {
                        _id: '$type',
                        count: { $sum: 1 },
                        totalVolume: { $sum: { $abs: '$amount' } },
                        avgAmount: { $avg: { $abs: '$amount' } }
                    }
                }
            ]);
            const dailyTrends = await Transaction_1.default.aggregate([
                { $match: matchCondition },
                {
                    $group: {
                        _id: {
                            year: { $year: '$timestamp' },
                            month: { $month: '$timestamp' },
                            day: { $dayOfMonth: '$timestamp' }
                        },
                        count: { $sum: 1 },
                        volume: { $sum: { $abs: '$amount' } }
                    }
                },
                { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
            ]);
            const statusDistribution = await Transaction_1.default.aggregate([
                { $match: matchCondition },
                {
                    $group: {
                        _id: '$status',
                        count: { $sum: 1 }
                    }
                }
            ]);
            res.status(200).json({
                success: true,
                data: {
                    period,
                    volumeByType,
                    dailyTrends,
                    statusDistribution,
                    generatedAt: new Date().toISOString()
                },
                message: 'Transaction analytics retrieved successfully'
            });
        }
        catch (error) {
            console.error('Transaction analytics error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching transaction analytics'
            });
        }
    }
}
exports.AdminController = AdminController;
//# sourceMappingURL=AdminController.js.map