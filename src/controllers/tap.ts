import { Request, Response } from 'express';
import User from '../models/User';
import Transaction from '../models/Transaction';
import { UserAction, Session } from '../models/Analytics';
import { IApiResponse, IUser } from '../types';
import { v4 as uuidv4 } from 'uuid';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    walletAddress: string;
    level: number;
  };
}

export class TapController {
  
  /**
   * Process tap actions for the user
   * @route POST /api/game/tap
   */
  static async processTaps(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    const startTime = Date.now();
    const sessionId = req.headers['x-session-id'] as string || uuidv4();
    
    try {
      const { taps } = req.body;
      const userId = req.user!.userId;
      
      // Validate input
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

      // Get user from database
const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Reset daily limits if needed
      (user as any).resetDailyLimits();

      // Store previous state for analytics
      const levelBefore = user.level;
      const balanceBefore = user.tokenBalance;

      // Process taps
      const result = (user as any).processTaps(taps);
      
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

      // Save user updates
      await user.save();

      // Create transaction record
      await Transaction.create({
        userId,
        type: 'tap',
        amount: result.earnedTokens!,
        gameData: {
          tapsEarned: taps,
          levelMultiplier: (user as any).calculateLevelMultiplier(),
          levelBefore,
          levelAfter: user.level
        },
        balanceBefore,
        balanceAfter: user.tokenBalance,
        status: 'completed',
        timestamp: new Date()
      });

      // Log user action for analytics
      await TapController.logUserAction(userId, sessionId, req, 'tap', {
        success: true,
        processingTime: Date.now() - startTime
      }, {
        tapsCount: taps,
        levelBefore,
        levelAfter: user.level,
        tokensEarned: result.earnedTokens!,
        balanceBefore,
        balanceAfter: user.tokenBalance
      });

      // Update session activity
      await TapController.updateSessionActivity(sessionId, userId, {
        tapsPerformed: taps,
        tokensEarned: result.earnedTokens!,
        levelsGained: result.newLevel ? 1 : 0
      });

      res.status(200).json({
        success: true,
        message: 'Taps processed successfully',
        data: {
          tapsProcessed: taps,
          tokensEarned: result.earnedTokens!,
          newLevel: result.newLevel,
          levelMultiplier: (user as any).calculateLevelMultiplier(),
          userStats: {
            level: user.level,
            totalTaps: user.totalTaps,
            dailyTapsLeft: user.dailyTapsLeft,
            tokenBalance: user.tokenBalance,
            tapsToNextLevel: (user as any).getTapsRequiredForNextLevel()
          }
        }
      });

    } catch (error) {
      console.error('Tap processing error:', error);
      
      // Log error for analytics
      await TapController.logUserAction(req.user!.userId, sessionId, req, 'tap', {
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

  /**
   * Get user's current game status
   * @route GET /api/game/status
   */
  static async getGameStatus(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const userId = req.user!.userId;
      
const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Reset daily limits if needed
      (user as any).resetDailyLimits();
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
            levelMultiplier: (user as any).calculateLevelMultiplier(),
            tapsToNextLevel: (user as any).getTapsRequiredForNextLevel(),
            canWithdraw: (user as any).canWithdraw(),
            dailyResetTime: user.lastResetTime
          }
        }
      });

    } catch (error) {
      console.error('Get game status error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching game status'
      });
    }
  }

  /**
   * Get tap leaderboard
   * @route GET /api/game/leaderboard
   */
  static async getLeaderboard(req: Request, res: Response<IApiResponse>) {
    try {
      const { period = 'all', limit = 10 } = req.query;
      
      let matchCondition = {};
      
      if (period === 'daily') {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        matchCondition = { lastResetTime: { $gte: today } };
      } else if (period === 'weekly') {
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        matchCondition = { lastResetTime: { $gte: weekAgo } };
      }

      const leaderboard = await User.find(matchCondition)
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

    } catch (error) {
      console.error('Leaderboard error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching leaderboard'
      });
    }
  }

  /**
   * Get user's tap history
   * @route GET /api/game/tap-history
   */
  static async getTapHistory(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const userId = req.user!.userId;
      const { page = 1, limit = 20 } = req.query;
      
      const skip = (Number(page) - 1) * Number(limit);
      
      const tapHistory = await Transaction.find({
        userId,
        type: 'tap'
      })
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean();

      const total = await Transaction.countDocuments({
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

    } catch (error) {
      console.error('Tap history error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching tap history'
      });
    }
  }

  /**
   * Log user action for analytics
   */
  private static async logUserAction(
    userId: string,
    sessionId: string,
    req: Request,
    action: string,
    result: any,
    gameData?: any
  ) {
    try {
      await UserAction.create({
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
    } catch (error) {
      console.error('Failed to log user action:', error);
    }
  }

  /**
   * Update session activity
   */
  private static async updateSessionActivity(
    sessionId: string,
    userId: string,
    activity: any
  ) {
    try {
      await Session.findOneAndUpdate(
        { sessionId, userId },
        {
          $inc: {
            actions: 1,
            'gameActivity.tapsPerformed': activity.tapsPerformed || 0,
            'gameActivity.tokensEarned': activity.tokensEarned || 0,
            'gameActivity.levelsGained': activity.levelsGained || 0
          },
          $set: {
            isActive: true
          }
        },
        { upsert: true }
      );
    } catch (error) {
      console.error('Failed to update session activity:', error);
    }
  }
}

export default TapController;
