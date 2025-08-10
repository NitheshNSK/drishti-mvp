import { Request, Response } from 'express';
import User from '../models/User';
import StakingPool from '../models/StakingPool';
import Transaction from '../models/Transaction';
import Settings from '../models/Settings';
import { UserAction, Session } from '../models/Analytics';
import { IApiResponse, IStakingPool } from '../types';
import { v4 as uuidv4 } from 'uuid';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    walletAddress: string;
    level: number;
  };
}

interface StakingPoolConfig {
  poolType: 'starter' | 'growth' | 'power' | 'vip';
  apy: number;
  lockPeriod: number; // in days
  minLevel: number;
  minStakeAmount: number;
  maxStakeAmount: number;
  description: string;
}

export class StakingController {
  
  // Staking pool configurations
  private static stakingConfigs: StakingPoolConfig[] = [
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

  /**
   * Get all available staking pools
   * @route GET /api/staking/pools
   */
  static async getStakingPools(req: Request, res: Response<IApiResponse>) {
    try {
      // Get dynamic APY rates from settings if available
      const dynamicAPYs = await Promise.all([
        Settings.getSetting('starter_pool_apy'),
        Settings.getSetting('growth_pool_apy'),
        Settings.getSetting('power_pool_apy'),
        Settings.getSetting('vip_pool_apy')
      ]);

      const pools = StakingController.stakingConfigs.map((config, index) => ({
        ...config,
        apy: dynamicAPYs[index] || config.apy, // Use dynamic APY if available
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

    } catch (error) {
      console.error('Get staking pools error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching staking pools'
      });
    }
  }

  /**
   * Join a staking pool
   * @route POST /api/staking/join
   */
  static async joinStakingPool(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    const startTime = Date.now();
    const sessionId = req.headers['x-session-id'] as string || uuidv4();
    
    try {
      const { poolType, amount } = req.body;
      const userId = req.user!.userId;

      // Validate input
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

      // Get user from database
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Get pool configuration
      const poolConfig = StakingController.stakingConfigs.find(p => p.poolType === poolType);
      if (!poolConfig) {
        return res.status(400).json({
          success: false,
          message: 'Invalid pool type'
        });
      }

      // Check user level requirement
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

      // Check stake amount limits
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

      // Check if user has sufficient balance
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

      // Check if user already has an active stake in this pool
      const existingStake = await StakingPool.findOne({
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

      // Get dynamic APY from settings
      const dynamicAPY = await Settings.getSetting(`${poolType}_pool_apy`) || poolConfig.apy;

      // Calculate staking end date
      const stakeStart = new Date();
      const stakeEnd = new Date();
      stakeEnd.setDate(stakeStart.getDate() + poolConfig.lockPeriod);

      // Store previous balance
      const balanceBefore = user.tokenBalance;

      // Create staking pool entry
      const stakingPool = await StakingPool.create({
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

      // Update user balance
      user.tokenBalance -= amount;
      user.stakedAmount += amount;
      await user.save();

      // Create transaction record
      await Transaction.create({
        userId,
        type: 'stake',
        amount: -amount, // Negative because tokens are being staked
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

      // Log user action for analytics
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

      // Update session activity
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
            totalStakingPools: await StakingPool.countDocuments({ userId, status: 'active' })
          }
        }
      });

    } catch (error) {
      console.error('Join staking pool error:', error);
      
      // Log error for analytics
      await StakingController.logUserAction(req.user!.userId, sessionId, req, 'stake', {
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

  /**
   * Get user's active staking positions
   * @route GET /api/staking/positions
   */
  static async getUserStakingPositions(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const userId = req.user!.userId;
      const { status = 'active' } = req.query;

      const positions = await StakingPool.find({
        userId,
        ...(status !== 'all' && { status })
      }).sort({ createdAt: -1 });

      // Calculate current rewards for active positions
      const positionsWithRewards = await Promise.all(
        positions.map(async (position) => {
          const currentRewards = StakingController.calculateCurrentRewards(
            position.stakedAmount,
            position.apy,
            position.stakeStart,
            new Date(),
            position.lockPeriod
          );

          return {
            ...position.toObject(),
            currentRewards,
            timeRemaining: StakingController.calculateTimeRemaining(position.stakeEnd),
            canWithdraw: position.status === 'active' && new Date() >= position.stakeEnd,
            earlyWithdrawalPenalty: position.status === 'active' && new Date() < position.stakeEnd ? 0.5 : 0
          };
        })
      );

      // Calculate totals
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

    } catch (error) {
      console.error('Get staking positions error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching staking positions'
      });
    }
  }

  /**
   * Withdraw from staking pool
   * @route POST /api/staking/withdraw
   */
  static async withdrawFromStaking(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    const startTime = Date.now();
    const sessionId = req.headers['x-session-id'] as string || uuidv4();
    
    try {
      const { stakingPoolId, isEarlyWithdrawal = false } = req.body;
      const userId = req.user!.userId;

      if (!stakingPoolId) {
        return res.status(400).json({
          success: false,
          message: 'Staking pool ID is required'
        });
      }

      // Get staking pool
      const stakingPool = await StakingPool.findOne({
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

      // Get user from database
      const user = await User.findById(userId);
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

      // Calculate rewards
      const totalRewards = StakingController.calculateCurrentRewards(
        stakingPool.stakedAmount,
        stakingPool.apy,
        stakingPool.stakeStart,
        now,
        stakingPool.lockPeriod
      );

      // Apply early withdrawal penalty if applicable
      const penaltyRate = isEarly ? 0.5 : 0;
      const penalty = totalRewards * penaltyRate;
      const finalRewards = totalRewards - penalty;

      const totalWithdrawal = stakingPool.stakedAmount + finalRewards;
      const balanceBefore = user.tokenBalance;

      // Update staking pool status
      stakingPool.status = isEarly ? 'early_withdrawal' : 'completed';
      stakingPool.rewardsEarned = finalRewards;
      await stakingPool.save();

      // Update user balance
      user.tokenBalance += totalWithdrawal;
      user.stakedAmount -= stakingPool.stakedAmount;
      await user.save();

      // Create withdrawal transaction
      await Transaction.create({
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

      // Log user action for analytics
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

    } catch (error) {
      console.error('Withdraw from staking error:', error);
      
      // Log error for analytics
      await StakingController.logUserAction(req.user!.userId, sessionId, req, 'unstake', {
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

  /**
   * Get staking analytics and statistics
   * @route GET /api/staking/analytics
   */
  static async getStakingAnalytics(req: Request, res: Response<IApiResponse>) {
    try {
      const { period = 'all' } = req.query;
      
      let matchCondition: any = {};
      
      if (period === 'daily') {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        matchCondition.createdAt = { $gte: today };
      } else if (period === 'weekly') {
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        matchCondition.createdAt = { $gte: weekAgo };
      }

      // Get overall statistics
      const totalStaked = await StakingPool.aggregate([
        { $match: { status: 'active' } },
        { $group: { _id: null, total: { $sum: '$stakedAmount' } } }
      ]);

      const poolStats = await StakingPool.aggregate([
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

      const statusStats = await StakingPool.aggregate([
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
            activePositions: await StakingPool.countDocuments({ status: 'active' })
          },
          poolBreakdown: poolStats,
          statusBreakdown: statusStats,
          generatedAt: new Date().toISOString()
        },
        message: 'Staking analytics retrieved successfully'
      });

    } catch (error) {
      console.error('Get staking analytics error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching staking analytics'
      });
    }
  }

  // Socket.IO methods
  
  /**
   * Join staking pool via Socket.IO
   */
  static async joinStakingPoolViaSocket(
    user: { userId: string; walletAddress: string; level: number },
    poolType: string,
    amount: number
  ) {
    // Reuse the main logic from joinStakingPool but adapt for socket
    const userId = user.userId;
    
    // Validate input
    const validation = StakingController.validateStakeRequest(poolType, amount);
    if (!validation.valid) {
      throw new Error(validation.message);
    }

    // Get user from database
    const dbUser = await User.findById(userId);
    if (!dbUser) {
      throw new Error('User not found');
    }

    // Get pool configuration
    const poolConfig = StakingController.stakingConfigs.find(p => p.poolType === poolType);
    if (!poolConfig) {
      throw new Error('Invalid pool type');
    }

    // Check user level requirement
    if (dbUser.level < poolConfig.minLevel) {
      throw new Error(`Minimum level ${poolConfig.minLevel} required for ${poolType} pool`);
    }

    // Check stake amount limits
    if (amount < poolConfig.minStakeAmount || amount > poolConfig.maxStakeAmount) {
      throw new Error(`Stake amount must be between ${poolConfig.minStakeAmount} and ${poolConfig.maxStakeAmount} $DRISHTI`);
    }

    // Check if user has sufficient balance
    if (dbUser.tokenBalance < amount) {
      throw new Error('Insufficient token balance');
    }

    // Check if user already has an active stake in this pool
    const existingStake = await StakingPool.findOne({
      userId,
      poolType,
      status: 'active'
    });

    if (existingStake) {
      throw new Error(`You already have an active stake in the ${poolType} pool`);
    }

    // Get dynamic APY from settings
    const dynamicAPY = await Settings.getSetting(`${poolType}_pool_apy`) || poolConfig.apy;

    // Calculate staking end date
    const stakeStart = new Date();
    const stakeEnd = new Date();
    stakeEnd.setDate(stakeStart.getDate() + poolConfig.lockPeriod);

    // Store previous balance
    const balanceBefore = dbUser.tokenBalance;

    // Create staking pool entry
    const stakingPool = await StakingPool.create({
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

    // Update user balance
    dbUser.tokenBalance -= amount;
    dbUser.stakedAmount += amount;
    await dbUser.save();

    // Create transaction record
    await Transaction.create({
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
        totalStakingPools: await StakingPool.countDocuments({ userId, status: 'active' })
      }
    };
  }

  /**
   * Withdraw from staking pool via Socket.IO
   */
  static async withdrawFromStakingViaSocket(
    user: { userId: string; walletAddress: string; level: number },
    stakingPoolId: string,
    isEarlyWithdrawal: boolean = false
  ) {
    const userId = user.userId;

    if (!stakingPoolId) {
      throw new Error('Staking pool ID is required');
    }

    // Get staking pool
    const stakingPool = await StakingPool.findOne({
      _id: stakingPoolId,
      userId,
      status: 'active'
    });

    if (!stakingPool) {
      throw new Error('Active staking pool not found');
    }

    // Get user from database
    const dbUser = await User.findById(userId);
    if (!dbUser) {
      throw new Error('User not found');
    }

    const now = new Date();
    const isEarly = now < stakingPool.stakeEnd;
    
    if (isEarly && !isEarlyWithdrawal) {
      throw new Error('Staking period not complete. Use early withdrawal if needed.');
    }

    // Calculate rewards
    const totalRewards = StakingController.calculateCurrentRewards(
      stakingPool.stakedAmount,
      stakingPool.apy,
      stakingPool.stakeStart,
      now,
      stakingPool.lockPeriod
    );

    // Apply early withdrawal penalty if applicable
    const penaltyRate = isEarly ? 0.5 : 0;
    const penalty = totalRewards * penaltyRate;
    const finalRewards = totalRewards - penalty;

    const totalWithdrawal = stakingPool.stakedAmount + finalRewards;
    const balanceBefore = dbUser.tokenBalance;

    // Update staking pool status
    stakingPool.status = isEarly ? 'early_withdrawal' : 'completed';
    stakingPool.rewardsEarned = finalRewards;
    await stakingPool.save();

    // Update user balance
    dbUser.tokenBalance += totalWithdrawal;
    dbUser.stakedAmount -= stakingPool.stakedAmount;
    await dbUser.save();

    // Create withdrawal transaction
    await Transaction.create({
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

  /**
   * Get user staking positions via Socket.IO
   */
  static async getUserStakingPositionsViaSocket(
    user: { userId: string; walletAddress: string; level: number }
  ) {
    const userId = user.userId;
    
    const positions = await StakingPool.find({
      userId,
      status: { $in: ['active', 'completed', 'early_withdrawal'] }
    }).sort({ createdAt: -1 });

    // Calculate current rewards for active positions
    const positionsWithRewards = await Promise.all(
      positions.map(async (position) => {
        const currentRewards = StakingController.calculateCurrentRewards(
          position.stakedAmount,
          position.apy,
          position.stakeStart,
          new Date(),
          position.lockPeriod
        );

        return {
          ...position.toObject(),
          currentRewards,
          timeRemaining: StakingController.calculateTimeRemaining(position.stakeEnd),
          canWithdraw: position.status === 'active' && new Date() >= position.stakeEnd,
          earlyWithdrawalPenalty: position.status === 'active' && new Date() < position.stakeEnd ? 0.5 : 0
        };
      })
    );

    return positionsWithRewards;
  }

  // Helper methods

  /**
   * Validate stake request
   */
  private static validateStakeRequest(poolType: string, amount: number): { valid: boolean; message?: string } {
    const validPoolTypes = ['starter', 'growth', 'power', 'vip'];
    
    if (!poolType || !validPoolTypes.includes(poolType)) {
      return { valid: false, message: 'Invalid pool type. Must be one of: starter, growth, power, vip' };
    }

    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return { valid: false, message: 'Invalid stake amount' };
    }

    return { valid: true };
  }

  /**
   * Calculate estimated rewards for staking
   */
  private static calculateEstimatedRewards(amount: number, apy: number, lockPeriodDays: number): number {
    const annualReward = amount * (apy / 100);
    const dailyReward = annualReward / 365;
    return dailyReward * lockPeriodDays;
  }

  /**
   * Calculate current rewards based on time elapsed
   */
  private static calculateCurrentRewards(
    stakedAmount: number,
    apy: number,
    stakeStart: Date,
    currentDate: Date,
    lockPeriodDays: number
  ): number {
    const daysElapsed = Math.floor((currentDate.getTime() - stakeStart.getTime()) / (1000 * 60 * 60 * 24));
    const maxDays = Math.min(daysElapsed, lockPeriodDays);
    
    const annualReward = stakedAmount * (apy / 100);
    const dailyReward = annualReward / 365;
    
    return dailyReward * maxDays;
  }

  /**
   * Calculate time remaining until stake maturity
   */
  private static calculateTimeRemaining(endDate: Date): { days: number; hours: number; minutes: number } {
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
            actions: 1
          },
          $set: {
            isActive: true,
            'gameActivity.stakingActivity': activity.stakingActivity
          }
        },
        { upsert: true }
      );
    } catch (error) {
      console.error('Failed to update session activity:', error);
    }
  }
}

export default StakingController;
