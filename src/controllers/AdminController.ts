import { Request, Response } from 'express';
import User from '../models/User';
import Transaction from '../models/Transaction';
import StakingPool from '../models/StakingPool';
import Referral from '../models/Referral';
import Settings from '../models/Settings';
import { UserAction, DailyStats, Session } from '../models/Analytics';
import { IApiResponse } from '../types';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    walletAddress: string;
    level: number;
  };
}

export class AdminController {
  
  /**
   * Get comprehensive dashboard analytics
   * @route GET /api/admin/dashboard
   */
  static async getDashboardAnalytics(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(today.getDate() - 1);
      
      const weekAgo = new Date(today);
      weekAgo.setDate(today.getDate() - 7);
      
      const monthAgo = new Date(today);
      monthAgo.setMonth(today.getMonth() - 1);

      // User Statistics
      const totalUsers = await User.countDocuments();
      const activeUsers = await User.countDocuments({ isActive: true, isBanned: false });
      const bannedUsers = await User.countDocuments({ isBanned: true });
      const newUsersToday = await User.countDocuments({ 
        createdAt: { $gte: yesterday } 
      });

      // Token Economy
      const totalTokensInCirculation = await User.aggregate([
        { $group: { _id: null, total: { $sum: '$tokenBalance' } } }
      ]);
      
      const totalStakedTokens = await User.aggregate([
        { $group: { _id: null, total: { $sum: '$stakedAmount' } } }
      ]);

      // Transaction Statistics
      const totalTransactions = await Transaction.countDocuments();
      const dailyTransactions = await Transaction.countDocuments({
        timestamp: { $gte: yesterday }
      });
      
      const transactionVolume = await Transaction.aggregate([
        { $group: { _id: null, volume: { $sum: { $abs: '$amount' } } } }
      ]);

      // Staking Statistics
      const activeStakingPools = await StakingPool.countDocuments({ status: 'active' });
      const completedStakes = await StakingPool.countDocuments({ status: 'completed' });
      
      const stakingBreakdown = await StakingPool.aggregate([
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

      // Referral Statistics
      const totalReferrals = await Referral.countDocuments();
      const pendingBonuses = await Referral.countDocuments({
        referralBonusGiven: false,
        referralTapsCompleted: { $gte: parseInt(process.env.MIN_REFERRAL_TAPS || '100') }
      });

      // Game Activity (from UserActions)
      const gameActivityToday = await UserAction.aggregate([
        { $match: { timestamp: { $gte: yesterday } } },
        {
          $group: {
            _id: '$actionType',
            count: { $sum: 1 }
          }
        }
      ]);

      // Top Users by Level
      const topUsers = await User.find({ isActive: true })
        .sort({ level: -1, tokenBalance: -1 })
        .limit(10)
        .select('walletAddress level tokenBalance stakedAmount totalTaps createdAt');

      // Recent Transactions
      const recentTransactions = await Transaction.find()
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

    } catch (error) {
      console.error('Admin dashboard error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching dashboard data'
      });
    }
  }

  /**
   * Get detailed user analytics
   * @route GET /api/admin/users/analytics
   */
  static async getUserAnalytics(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const { period = '7d', userId } = req.query;
      
      let matchCondition: any = {};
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

      // User distribution by level
      const levelDistribution = await User.aggregate([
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

      // User activity patterns
      const activityPatterns = await UserAction.aggregate([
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

      // Geographic distribution (if available)
      const geoDistribution = await Session.aggregate([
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

    } catch (error) {
      console.error('User analytics error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching user analytics'
      });
    }
  }

  /**
   * Ban or unban a user
   * @route PUT /api/admin/users/:userId/ban
   */
  static async toggleUserBan(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const { userId } = req.params;
      const { ban, reason } = req.body;

      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      user.isBanned = ban;
      await user.save();

      // Log admin action
      await UserAction.create({
        userId: req.user!.userId,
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

    } catch (error) {
      console.error('Toggle user ban error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error updating user ban status'
      });
    }
  }

  /**
   * Get system health and performance metrics
   * @route GET /api/admin/system/health
   */
  static async getSystemHealth(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const memoryUsage = process.memoryUsage();
      const uptime = process.uptime();
      
      // Database health checks
      const dbHealth = {
        users: await User.countDocuments(),
        transactions: await Transaction.countDocuments(),
        stakingPools: await StakingPool.countDocuments(),
        referrals: await Referral.countDocuments(),
        settings: await Settings.countDocuments()
      };

      // Recent error count (last 24 hours)
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      
      const recentErrors = await UserAction.countDocuments({
        timestamp: { $gte: yesterday },
        'result.success': false
      });

      // Average response times (simulated - would need actual metrics in production)
      const performanceMetrics = {
        avgResponseTime: Math.random() * 100 + 50, // ms
        activeConnections: Math.floor(Math.random() * 100) + 10,
        requestsPerMinute: Math.floor(Math.random() * 1000) + 100
      };

      res.status(200).json({
        success: true,
        data: {
          server: {
            uptime: uptime,
            memory: {
              used: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
              total: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
              external: Math.round(memoryUsage.external / 1024 / 1024) // MB
            },
            cpu: {
              usage: Math.random() * 100 // Simulated CPU usage %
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

    } catch (error) {
      console.error('System health error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching system health'
      });
    }
  }

  /**
   * Export user data for backup/analysis
   * @route GET /api/admin/export/users
   */
  static async exportUserData(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const { format = 'json', limit = 1000 } = req.query;
      
      const users = await User.find({ isActive: true })
        .limit(parseInt(limit as string))
        .select('-__v')
        .lean();

      // Add transaction summaries
      const enrichedUsers = await Promise.all(
        users.map(async (user) => {
          const transactionCount = await Transaction.countDocuments({ userId: user._id });
          const stakingCount = await StakingPool.countDocuments({ userId: user._id });
          
          return {
            ...user,
            transactionCount,
            stakingCount,
            exportedAt: new Date().toISOString()
          };
        })
      );

      if (format === 'csv') {
        // Convert to CSV format
        const csvHeader = Object.keys(enrichedUsers[0] || {}).join(',');
        const csvData = enrichedUsers.map(user => 
          Object.values(user).map(value => 
            typeof value === 'string' ? `"${value}"` : value
          ).join(',')
        ).join('\n');
        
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

    } catch (error) {
      console.error('Export user data error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error exporting user data'
      });
    }
  }

  /**
   * Get detailed transaction analytics
   * @route GET /api/admin/transactions/analytics
   */
  static async getTransactionAnalytics(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const { period = '7d', type } = req.query;
      
      let matchCondition: any = {};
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

      // Transaction volume by type
      const volumeByType = await Transaction.aggregate([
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

      // Daily transaction trends
      const dailyTrends = await Transaction.aggregate([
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

      // Status distribution
      const statusDistribution = await Transaction.aggregate([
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

    } catch (error) {
      console.error('Transaction analytics error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching transaction analytics'
      });
    }
  }
}
