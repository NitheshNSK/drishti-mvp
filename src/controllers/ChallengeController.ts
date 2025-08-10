import { Request, Response } from 'express';
import User from '../models/User';
import Challenge from '../models/Challenge';
import Transaction from '../models/Transaction';
import { UserAction } from '../models/Analytics';
import { IApiResponse } from '../types';
import { v4 as uuidv4 } from 'uuid';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    walletAddress: string;
    level: number;
  };
}

export class ChallengeController {
  
  /**
   * Get user's daily challenges
   * @route GET /api/challenges/daily
   */
  static async getDailyChallenges(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const userId = req.user!.userId;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);

      // Get existing challenges for today
      let challenges = await Challenge.find({
        userId,
        isDaily: true,
        expiresAt: { $gte: today, $lt: tomorrow }
      }).sort({ difficulty: 1, createdAt: 1 });

      // If no challenges exist for today, create them
      if (challenges.length === 0) {
        challenges = await ChallengeController.generateDailyChallenges(userId);
      }

      // Check for expired challenges and update status
      for (const challenge of challenges) {
        if (challenge.isExpired() && challenge.status === 'active') {
          challenge.status = 'expired';
          await challenge.save();
        }
      }

      // Get user's daily claim status
      const dailyClaimChallenge = await Challenge.findOne({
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

    } catch (error) {
      console.error('Get daily challenges error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching daily challenges'
      });
    }
  }

  /**
   * Claim daily login reward
   * @route POST /api/challenges/daily-claim
   */
  static async claimDailyReward(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    const startTime = Date.now();
    const sessionId = req.headers['x-session-id'] as string || uuidv4();
    
    try {
      const userId = req.user!.userId;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);

      // Get user
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Check if daily claim already exists for today
      let dailyClaimChallenge = await Challenge.findOne({
        userId,
        type: 'daily_claim',
        expiresAt: { $gte: today, $lt: tomorrow }
      });

      // If no daily claim exists, create one
      if (!dailyClaimChallenge) {
        const streakDay = await ChallengeController.calculateLoginStreak(userId);
        dailyClaimChallenge = await ChallengeController.createDailyClaimChallenge(userId, streakDay);
      }

      // Check if already claimed
      if (dailyClaimChallenge.status === 'claimed') {
        return res.status(400).json({
          success: false,
          message: 'Daily reward already claimed today'
        });
      }

      // Auto-complete the daily claim challenge
      if (dailyClaimChallenge.status === 'active') {
        dailyClaimChallenge.updateProgress(1);
        await dailyClaimChallenge.save();
      }

      // Claim rewards
      if (!dailyClaimChallenge.canClaim()) {
        return res.status(400).json({
          success: false,
          message: 'Daily reward not available for claiming'
        });
      }

      const rewards = dailyClaimChallenge.claimRewards();
      await dailyClaimChallenge.save();

      // Update user balances
      const balanceBefore = {
        tokens: user.tokenBalance,
        chips: user.chipBalance
      };

      user.tokenBalance += rewards.tokens || 0;
      user.chipBalance += rewards.chips || 0;
      await user.save();

      // Create transaction record
      await Transaction.create({
        userId,
        type: 'referral', // Using referral type for daily claim rewards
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

      // Log user action
      await UserAction.create({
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

    } catch (error) {
      console.error('Claim daily reward error:', error);
      
      await UserAction.create({
        userId: req.user!.userId,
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

  /**
   * Claim challenge reward
   * @route POST /api/challenges/:challengeId/claim
   */
  static async claimChallengeReward(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    const startTime = Date.now();
    const sessionId = req.headers['x-session-id'] as string || uuidv4();
    
    try {
      const { challengeId } = req.params;
      const userId = req.user!.userId;

      // Get challenge
      const challenge = await Challenge.findOne({
        _id: challengeId,
        userId
      });

      if (!challenge) {
        return res.status(404).json({
          success: false,
          message: 'Challenge not found'
        });
      }

      // Check if can claim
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

      // Get user
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Claim rewards
      const rewards = challenge.claimRewards();
      await challenge.save();

      // Update user balances
      const balanceBefore = {
        tokens: user.tokenBalance,
        chips: user.chipBalance
      };

      user.tokenBalance += rewards.tokens || 0;
      user.chipBalance += rewards.chips || 0;
      await user.save();

      // Create transaction record
      if (rewards.tokens > 0) {
        await Transaction.create({
          userId,
          type: 'referral', // Using referral type for challenge rewards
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

      // Log user action
      await UserAction.create({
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

    } catch (error) {
      console.error('Claim challenge reward error:', error);
      
      await UserAction.create({
        userId: req.user!.userId,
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

  /**
   * Update challenge progress (called internally)
   */
  static async updateChallengeProgress(
    userId: string, 
    condition: string, 
    progress: number,
    gameType?: string
  ) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);

      // Find active challenges that match the condition
      const challenges = await Challenge.find({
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
    } catch (error) {
      console.error('Update challenge progress error:', error);
      return [];
    }
  }

  /**
   * Generate daily challenges for a user
   */
  private static async generateDailyChallenges(userId: string) {
    const challenges = [];
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    
    // Get user to determine level-appropriate challenges
    const user = await User.findById(userId);
    if (!user) return [];

    // Tap-to-Earn Challenges
    const tapChallenges = [
      {
        challengeId: `tap-${userId}-${today.toDateString()}`,
        type: 'tap_challenge' as const,
        gameType: 'tap-to-earn' as const,
        title: 'Daily Tapper',
        description: 'Complete 500 taps today',
        requirements: {
          target: 500,
          current: 0,
          condition: 'tap_count' as const
        },
        rewards: {
          tokens: 10,
          chips: 5,
          experience: 50
        },
        difficulty: 'easy' as const
      },
      {
        challengeId: `earn-${userId}-${today.toDateString()}`,
        type: 'tap_challenge' as const,
        gameType: 'tap-to-earn' as const,
        title: 'Token Collector',
        description: 'Earn 5 tokens from tapping',
        requirements: {
          target: 5,
          current: 0,
          condition: 'tokens_earned' as const
        },
        rewards: {
          tokens: 15,
          chips: 10,
          experience: 75
        },
        difficulty: 'medium' as const
      }
    ];

    // Lucky Wheel Challenges
    const wheelChallenges = [
      {
        challengeId: `spin-${userId}-${today.toDateString()}`,
        type: 'wheel_challenge' as const,
        gameType: 'lucky-wheel' as const,
        title: 'Lucky Spinner',
        description: 'Spin the wheel 5 times',
        requirements: {
          target: 5,
          current: 0,
          condition: 'spin_count' as const
        },
        rewards: {
          tokens: 8,
          chips: 15,
          experience: 40
        },
        difficulty: 'easy' as const
      },
      {
        challengeId: `winner-${userId}-${today.toDateString()}`,
        type: 'wheel_challenge' as const,
        gameType: 'lucky-wheel' as const,
        title: 'Fortune Favors',
        description: 'Win 2 wheel spins',
        requirements: {
          target: 2,
          current: 0,
          condition: 'win_count' as const
        },
        rewards: {
          tokens: 20,
          chips: 25,
          experience: 100
        },
        difficulty: 'hard' as const
      }
    ];

    // Select challenges based on user level
    let selectedChallenges: any[] = [...tapChallenges];
    if (user.level >= 3) {
      selectedChallenges.push(wheelChallenges[0]);
    }
    if (user.level >= 10) {
      selectedChallenges.push(wheelChallenges[1]);
    }

    // Create challenges in database
    for (const challengeData of selectedChallenges) {
      const challenge = await Challenge.create({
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

  /**
   * Create daily claim challenge
   */
  private static async createDailyClaimChallenge(userId: string, streakDay: number) {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    // Calculate streak-based rewards
    const baseTokens = 5;
    const baseChips = 3;
    const streakMultiplier = Math.min(1 + (streakDay - 1) * 0.1, 2.0); // Max 2x multiplier

    return await Challenge.create({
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

  /**
   * Calculate login streak
   */
  private static async calculateLoginStreak(userId: string): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Get yesterday's daily claim
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const dayAfterYesterday = new Date(yesterday);
    dayAfterYesterday.setDate(yesterday.getDate() + 1);

    const yesterdaysClaim = await Challenge.findOne({
      userId,
      type: 'daily_claim',
      status: 'claimed',
      expiresAt: { $gte: yesterday, $lt: dayAfterYesterday }
    });

    if (yesterdaysClaim) {
      return yesterdaysClaim.streakDay + 1;
    }

    return 1; // Start new streak
  }
}
