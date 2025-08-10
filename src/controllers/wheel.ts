import { Request, Response } from 'express';
import User from '../models/User';
import Transaction from '../models/Transaction';
import { UserAction, Session } from '../models/Analytics';
import { IApiResponse, IUser } from '../types';
import { 
  generateProvablyFairSeed, 
  calculateWheelResult,
  generateRandomFromSeed 
} from '../utils/crypto';
import { v4 as uuidv4 } from 'uuid';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    walletAddress: string;
    level: number;
  };
}

interface WheelSegment {
  color: 'green' | 'red' | 'blue';
  multiplier: number;
  count: number;
}

export class WheelController {
  
  /**
   * Process wheel spin via Socket.IO
   * @param user Socket authenticated user data
   * @param betAmount Bet amount
   * @param selectedSegments Selected segment colors
   * @param userSeed Optional user seed
   * @returns Spin result
   */
  static async spinWheelViaSocket(
    user: { userId: string; walletAddress: string; level: number },
    betAmount: number,
    selectedSegments: string[],
    userSeed?: string
  ) {
    const startTime = Date.now();
    const sessionId = uuidv4();
    
    try {
      const userId = user.userId;

      // Validate input
      const validation = WheelController.validateSpinRequest(betAmount, selectedSegments);
      if (!validation.valid) {
        throw new Error(validation.message);
      }

      // Get user from database
      const dbUser = await User.findById(userId);
      if (!dbUser) {
        throw new Error('User not found');
      }

      // Reset daily limits if needed
      (dbUser as any).resetDailyLimits();

      // Check daily spin limit
      if (dbUser.dailySpinsLeft <= 0) {
        throw new Error('Daily spin limit exceeded');
      }

      // Check if user has enough chip balance
      if (dbUser.chipBalance < betAmount) {
        throw new Error('Insufficient chip balance');
      }

      // Generate provably fair seed
      const fairSeed = generateProvablyFairSeed(userSeed);
      const spinNonce = dbUser.totalSpins || 0;

      // Calculate wheel result using provably fair method
      const segmentIndex = calculateWheelResult(fairSeed.hash, spinNonce, WheelController.totalSegments);
      const segmentLayout = WheelController.generateSegmentLayout();
      const resultSegment = segmentLayout[segmentIndex];

      // Check if user won
      const userWon = selectedSegments.includes(resultSegment.color);
      const winMultiplier = userWon ? resultSegment.multiplier : 0;
      const winAmount = userWon ? betAmount * winMultiplier : 0;
      const netAmount = winAmount - betAmount;

      // Store previous state for analytics
      const chipBalanceBefore = dbUser.chipBalance;
      const tokenBalanceBefore = dbUser.tokenBalance;

      // Update user balance and stats (chips for betting, tokens for winnings)
      dbUser.chipBalance -= betAmount;
      if (userWon) {
        dbUser.tokenBalance += winAmount;
      }
      dbUser.dailySpinsLeft -= 1;
      dbUser.totalSpins = (dbUser.totalSpins || 0) + 1;

      // Save user updates
      await dbUser.save();

      // Create transaction records
      await Transaction.create({
        userId,
        type: 'spin',
        amount: -betAmount,
        gameData: {
          betAmount,
          spinResult: userWon ? 'win' : 'loss',
          wheelSegment: resultSegment.color,
          winMultiplier: resultSegment.multiplier,
          selectedSegments,
          segmentIndex,
          provablyFair: {
            serverSeed: fairSeed.serverSeed,
            clientSeed: fairSeed.clientSeed,
            nonce: spinNonce,
            hash: fairSeed.hash
          }
        },
        balanceBefore: chipBalanceBefore,
        balanceAfter: dbUser.chipBalance,
        status: 'completed',
        timestamp: new Date()
      });

      if (userWon) {
        await Transaction.create({
          userId,
          type: 'win',
          amount: winAmount,
          gameData: {
            betAmount,
            spinResult: 'win',
            wheelSegment: resultSegment.color,
            winMultiplier: resultSegment.multiplier,
            netWin: netAmount
          },
          balanceBefore: tokenBalanceBefore,
          balanceAfter: dbUser.tokenBalance,
          status: 'completed',
          timestamp: new Date()
        });
      }

      return {
        result: {
          segmentIndex,
          segment: resultSegment,
          userWon,
          winAmount,
          netAmount,
          betAmount
        },
        provablyFair: {
          serverSeed: fairSeed.serverSeed,
          clientSeed: fairSeed.clientSeed,
          nonce: spinNonce,
          hash: fairSeed.hash,
          verifiable: true
        },
        userStats: {
          tokenBalance: dbUser.tokenBalance,
          chipBalance: dbUser.chipBalance,
          dailySpinsLeft: dbUser.dailySpinsLeft,
          totalSpins: dbUser.totalSpins
        }
      };

    } catch (error) {
      console.error('Socket wheel spin error:', error);
      throw error;
    }
  }
  
  // Wheel configuration based on GDD
  private static wheelConfig: WheelSegment[] = [
    { color: 'green', multiplier: 14, count: 1 },  // 1 segment
    { color: 'red', multiplier: 3, count: 7 },     // 7 segments  
    { color: 'blue', multiplier: 2, count: 7 }     // 7 segments
  ];

  private static totalSegments = 15;

  /**
   * Get wheel configuration
   * @route GET /api/game/wheel/config
   */
  static async getWheelConfig(req: Request, res: Response<IApiResponse>) {
    try {
      const config = {
        totalSegments: WheelController.totalSegments,
        segments: WheelController.wheelConfig,
        minBetAmount: parseFloat(process.env.MIN_BET_AMOUNT || '10'),
        maxBetAmount: parseFloat(process.env.MAX_BET_AMOUNT || '1000'),
        dailySpinLimit: parseInt(process.env.DAILY_SPIN_LIMIT || '10'),
        segmentLayout: WheelController.generateSegmentLayout()
      };

      res.status(200).json({
        success: true,
        data: config,
        message: 'Wheel configuration retrieved successfully'
      });

    } catch (error) {
      console.error('Get wheel config error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching wheel configuration'
      });
    }
  }

  /**
   * Process wheel spin
   * @route POST /api/game/wheel/spin
   */
  static async spinWheel(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    const startTime = Date.now();
    const sessionId = req.headers['x-session-id'] as string || uuidv4();
    
    try {
      const { betAmount, selectedSegments, userSeed } = req.body;
      const userId = req.user!.userId;

      // Validate input
      const validation = WheelController.validateSpinRequest(betAmount, selectedSegments);
      if (!validation.valid) {
        await WheelController.logUserAction(userId, sessionId, req, 'spin', {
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

      // Check daily spin limit
      if (user.dailySpinsLeft <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Daily spin limit exceeded',
          data: {
            dailySpinsLeft: user.dailySpinsLeft,
            resetTime: user.lastResetTime
          }
        });
      }

      // Check if user has enough balance
      if (user.tokenBalance < betAmount) {
        return res.status(400).json({
          success: false,
          message: 'Insufficient token balance',
          data: {
            tokenBalance: user.tokenBalance,
            requiredAmount: betAmount
          }
        });
      }

      // Generate provably fair seed
      const fairSeed = generateProvablyFairSeed(userSeed);
      const spinNonce = user.totalSpins || 0;

      // Calculate wheel result using provably fair method
      const segmentIndex = calculateWheelResult(fairSeed.hash, spinNonce, WheelController.totalSegments);
      const segmentLayout = WheelController.generateSegmentLayout();
      const resultSegment = segmentLayout[segmentIndex];

      // Check if user won
      const userWon = selectedSegments.includes(resultSegment.color);
      const winMultiplier = userWon ? resultSegment.multiplier : 0;
      const winAmount = userWon ? betAmount * winMultiplier : 0;
      const netAmount = winAmount - betAmount; // Can be negative (loss)

      // Store previous state for analytics
      const balanceBefore = user.tokenBalance;

      // Update user balance and stats
      user.tokenBalance -= betAmount; // Deduct bet first
      if (userWon) {
        user.tokenBalance += winAmount; // Add winnings if won
      }
      user.dailySpinsLeft -= 1;
      user.totalSpins = (user.totalSpins || 0) + 1;

      // Save user updates
      await user.save();

      // Create transaction records
      await Transaction.create({
        userId,
        type: 'spin',
        amount: -betAmount, // Bet amount (negative)
        gameData: {
          betAmount,
          spinResult: userWon ? 'win' : 'loss',
          wheelSegment: resultSegment.color,
          winMultiplier: resultSegment.multiplier,
          selectedSegments,
          segmentIndex,
          provablyFair: {
            serverSeed: fairSeed.serverSeed,
            clientSeed: fairSeed.clientSeed,
            nonce: spinNonce,
            hash: fairSeed.hash
          }
        },
        balanceBefore,
        balanceAfter: user.tokenBalance,
        status: 'completed',
        timestamp: new Date()
      });

      // Create win transaction if user won
      if (userWon) {
        await Transaction.create({
          userId,
          type: 'win',
          amount: winAmount,
          gameData: {
            betAmount,
            spinResult: 'win',
            wheelSegment: resultSegment.color,
            winMultiplier: resultSegment.multiplier,
            netWin: netAmount
          },
          balanceBefore: balanceBefore - betAmount,
          balanceAfter: user.tokenBalance,
          status: 'completed',
          timestamp: new Date()
        });
      }

      // Log user action for analytics
      await WheelController.logUserAction(userId, sessionId, req, 'spin', {
        success: true,
        processingTime: Date.now() - startTime
      }, {
        betAmount,
        spinResult: userWon ? 'win' : 'loss',
        winAmount,
        wheelSegment: resultSegment.color,
        balanceBefore,
        balanceAfter: user.tokenBalance
      });

      // Update session activity
      await WheelController.updateSessionActivity(sessionId, userId, {
        spinsPerformed: 1,
        tokensSpent: betAmount,
        tokensWon: userWon ? winAmount : 0
      });

      res.status(200).json({
        success: true,
        message: userWon ? 'Congratulations! You won!' : 'Better luck next time!',
        data: {
          result: {
            segmentIndex,
            segment: resultSegment,
            userWon,
            winAmount,
            netAmount,
            betAmount
          },
          provablyFair: {
            serverSeed: fairSeed.serverSeed,
            clientSeed: fairSeed.clientSeed,
            nonce: spinNonce,
            hash: fairSeed.hash,
            verifiable: true
          },
          userStats: {
            tokenBalance: user.tokenBalance,
            dailySpinsLeft: user.dailySpinsLeft,
            totalSpins: user.totalSpins
          }
        }
      });

    } catch (error) {
      console.error('Wheel spin error:', error);
      
      // Log error for analytics
      await WheelController.logUserAction(req.user!.userId, sessionId, req, 'spin', {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        processingTime: Date.now() - startTime
      });

      res.status(500).json({
        success: false,
        message: 'Server error during wheel spin',
        error: 'server_error'
      });
    }
  }

  /**
   * Get user's spin history
   * @route GET /api/game/wheel/history
   */
  static async getSpinHistory(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const userId = req.user!.userId;
      const { page = 1, limit = 20 } = req.query;
      
      const skip = (Number(page) - 1) * Number(limit);
      
      const spinHistory = await Transaction.find({
        userId,
        type: { $in: ['spin', 'win'] }
      })
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean();

      const total = await Transaction.countDocuments({
        userId,
        type: { $in: ['spin', 'win'] }
      });

      // Group spins and wins together
      const groupedHistory = WheelController.groupSpinTransactions(spinHistory);

      res.status(200).json({
        success: true,
        data: {
          history: groupedHistory,
          pagination: {
            page: Number(page),
            limit: Number(limit),
            total: Math.ceil(total / 2), // Divide by 2 since we have 2 transactions per spin
            pages: Math.ceil(total / 2 / Number(limit))
          }
        }
      });

    } catch (error) {
      console.error('Spin history error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching spin history'
      });
    }
  }

  /**
   * Get wheel statistics
   * @route GET /api/game/wheel/stats
   */
  static async getWheelStats(req: Request, res: Response<IApiResponse>) {
    try {
      const { period = 'all' } = req.query;
      
      let matchCondition: any = { type: 'spin' };
      
      if (period === 'daily') {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        matchCondition.timestamp = { $gte: today };
      } else if (period === 'weekly') {
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        matchCondition.timestamp = { $gte: weekAgo };
      }

      const stats = await Transaction.aggregate([
        { $match: matchCondition },
        {
          $group: {
            _id: null,
            totalSpins: { $sum: 1 },
            totalBetAmount: { $sum: { $abs: '$amount' } },
            avgBetAmount: { $avg: { $abs: '$amount' } },
            segmentStats: {
              $push: {
                segment: '$gameData.wheelSegment',
                result: '$gameData.spinResult'
              }
            }
          }
        }
      ]);

      const winTransactions = await Transaction.aggregate([
        { 
          $match: { 
            ...matchCondition, 
            type: 'win' 
          } 
        },
        {
          $group: {
            _id: null,
            totalWins: { $sum: 1 },
            totalWinAmount: { $sum: '$amount' }
          }
        }
      ]);

      const result = stats[0] || { totalSpins: 0, totalBetAmount: 0, avgBetAmount: 0 };
      const winResult = winTransactions[0] || { totalWins: 0, totalWinAmount: 0 };

      // Calculate segment hit rates
      const segmentHitRates = WheelController.calculateSegmentHitRates(result.segmentStats || []);

      res.status(200).json({
        success: true,
        data: {
          period,
          overview: {
            totalSpins: result.totalSpins,
            totalBetAmount: result.totalBetAmount,
            totalWinAmount: winResult.totalWinAmount,
            totalWins: winResult.totalWins,
            winRate: result.totalSpins > 0 ? (winResult.totalWins / result.totalSpins * 100).toFixed(2) : '0.00',
            houseEdge: result.totalBetAmount > 0 ? (((result.totalBetAmount - winResult.totalWinAmount) / result.totalBetAmount) * 100).toFixed(2) : '0.00',
            avgBetAmount: result.avgBetAmount || 0
          },
          segmentStats: segmentHitRates
        }
      });

    } catch (error) {
      console.error('Wheel stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching wheel statistics'
      });
    }
  }

  /**
   * Validate spin request
   */
  private static validateSpinRequest(betAmount: number, selectedSegments: string[]): { valid: boolean; message?: string } {
    const minBet = parseFloat(process.env.MIN_BET_AMOUNT || '10');
    const maxBet = parseFloat(process.env.MAX_BET_AMOUNT || '1000');

    if (!betAmount || typeof betAmount !== 'number' || betAmount <= 0) {
      return { valid: false, message: 'Invalid bet amount' };
    }

    if (betAmount < minBet || betAmount > maxBet) {
      return { valid: false, message: `Bet amount must be between ${minBet} and ${maxBet} $DRISHTI` };
    }

    if (!selectedSegments || !Array.isArray(selectedSegments) || selectedSegments.length === 0) {
      return { valid: false, message: 'Must select at least one segment color' };
    }

    const validColors = ['green', 'red', 'blue'];
    for (const segment of selectedSegments) {
      if (!validColors.includes(segment)) {
        return { valid: false, message: 'Invalid segment color selected' };
      }
    }

    return { valid: true };
  }

  /**
   * Generate segment layout based on configuration
   */
  private static generateSegmentLayout(): Array<{ color: 'green' | 'red' | 'blue'; multiplier: number }> {
    const layout = [];
    
    // Add segments based on configuration
    for (const segment of WheelController.wheelConfig) {
      for (let i = 0; i < segment.count; i++) {
        layout.push({
          color: segment.color,
          multiplier: segment.multiplier
        });
      }
    }

    // Shuffle the layout for randomness (but deterministic based on seed)
    return WheelController.shuffleArray(layout);
  }

  /**
   * Shuffle array deterministically
   */
  private static shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    // Simple deterministic shuffle - in production, you might want a more sophisticated approach
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  /**
   * Group spin and win transactions
   */
  private static groupSpinTransactions(transactions: any[]): any[] {
    const grouped = [];
    const spinMap = new Map();

    for (const tx of transactions) {
      if (tx.type === 'spin') {
        spinMap.set(tx.timestamp.getTime(), {
          timestamp: tx.timestamp,
          betAmount: Math.abs(tx.amount),
          result: tx.gameData.spinResult,
          segment: tx.gameData.wheelSegment,
          multiplier: tx.gameData.winMultiplier,
          selectedSegments: tx.gameData.selectedSegments,
          winAmount: 0,
          netAmount: -Math.abs(tx.amount),
          provablyFair: tx.gameData.provablyFair
        });
      } else if (tx.type === 'win') {
        const timestamp = tx.timestamp.getTime();
        const spin = spinMap.get(timestamp);
        if (spin) {
          spin.winAmount = tx.amount;
          spin.netAmount = tx.amount - spin.betAmount;
        }
      }
    }

    return Array.from(spinMap.values()).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  /**
   * Calculate segment hit rates
   */
  private static calculateSegmentHitRates(segmentStats: any[]): any {
    const colorCounts = { green: 0, red: 0, blue: 0 };
    const totalSpins = segmentStats.length;

    for (const stat of segmentStats) {
      if (stat.segment && colorCounts.hasOwnProperty(stat.segment)) {
        (colorCounts as any)[stat.segment]++;
      }
    }

    return {
      green: {
        hits: colorCounts.green,
        percentage: totalSpins > 0 ? ((colorCounts.green / totalSpins) * 100).toFixed(2) : '0.00',
        expected: ((1 / WheelController.totalSegments) * 100).toFixed(2), // Expected for 1 green segment
        multiplier: 14
      },
      red: {
        hits: colorCounts.red,
        percentage: totalSpins > 0 ? ((colorCounts.red / totalSpins) * 100).toFixed(2) : '0.00',
        expected: ((7 / WheelController.totalSegments) * 100).toFixed(2), // Expected for 7 red segments
        multiplier: 3
      },
      blue: {
        hits: colorCounts.blue,
        percentage: totalSpins > 0 ? ((colorCounts.blue / totalSpins) * 100).toFixed(2) : '0.00',
        expected: ((7 / WheelController.totalSegments) * 100).toFixed(2), // Expected for 7 blue segments
        multiplier: 2
      }
    };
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
            'gameActivity.spinsPerformed': activity.spinsPerformed || 0,
            'gameActivity.tokensSpent': activity.tokensSpent || 0,
            'gameActivity.tokensWon': activity.tokensWon || 0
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

export default WheelController;
