import { Server } from 'socket.io';
import { authenticateSocket } from '../middleware/auth';
import User from '../models/User';
import Transaction from '../models/Transaction';
import { UserAction, Session } from '../models/Analytics';
import { WheelController } from '../controllers/wheel';
import { StakingController } from '../controllers/staking';
import { DepositController } from '../controllers/DepositController';
import { v4 as uuidv4 } from 'uuid';

export const initializeSocketHandlers = (io: Server) => {
  // Apply authentication middleware
  io.use(authenticateSocket);

  io.on('connection', async (socket) => {
console.log(`User connected: ${(socket as any).user?.walletAddress} (${socket.id})`);

    // Join user to their personal room
socket.join(`user:${(socket as any).user?.userId}`);
    
    // Create or update session
    const sessionId = uuidv4();
(socket as any).sessionId = sessionId;
    
    try {
      await Session.findOneAndUpdate(
{ userId: (socket as any).user.userId, isActive: true },
        {
          sessionId,
          startTime: new Date(),
          ipAddress: socket.handshake.address,
          userAgent: socket.handshake.headers['user-agent'] || 'unknown',
          device: {
            type: socket.handshake.headers['x-device-type'] || 'unknown',
            os: socket.handshake.headers['x-os-name'] || 'unknown',
            browser: socket.handshake.headers['x-browser-name'] || 'unknown'
          },
          isActive: true
        },
        { upsert: true }
      );
    } catch (error) {
      console.error('Failed to create session:', error);
    }

    // Tap-to-Earn Real-time Events
    socket.on('tap:perform', async (data) => {
      const startTime = Date.now();
      
      try {
        const { taps } = data;
        const userId = (socket as any).user?.userId;
        
        if (!userId) {
          socket.emit('error', { message: 'Authentication required', code: 'AUTH_REQUIRED' });
          return;
        }

        // Validate input
        if (!taps || typeof taps !== 'number' || taps <= 0 || taps > 50) {
          socket.emit('error', { 
            message: 'Invalid tap count (must be 1-50 per request)', 
            code: 'INVALID_INPUT' 
          });
          return;
        }

        // Get user from database
        const user = await User.findById(userId);
        if (!user) {
          socket.emit('error', { message: 'User not found', code: 'USER_NOT_FOUND' });
          return;
        }

        // Reset daily limits if needed
        (user as any).resetDailyLimits();

        // Store previous state for analytics
        const levelBefore = user.level;
        const balanceBefore = user.tokenBalance;

        // Process taps
        const result = (user as any).processTaps(taps);
        
        if (!result.success) {
          socket.emit('tap:result', {
            success: false,
            message: result.message,
            userStats: {
              level: user.level,
              totalTaps: user.totalTaps,
              dailyTapsLeft: user.dailyTapsLeft,
              tokenBalance: user.tokenBalance,
              tapsToNextLevel: (user as any).getTapsRequiredForNextLevel()
            }
          });
          return;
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
        await logSocketAction(userId, sessionId, 'tap', {
          success: true,
          processingTime: Date.now() - startTime
        }, {
          tapsCount: taps,
          levelBefore,
          levelAfter: user.level,
          tokensEarned: result.earnedTokens!,
          balanceBefore,
          balanceAfter: user.tokenBalance
        }, socket);

        // Update session activity
        await updateSocketSession(sessionId, userId, {
          tapsPerformed: taps,
          tokensEarned: result.earnedTokens!,
          levelsGained: result.newLevel ? 1 : 0
        });

        // Emit successful tap result
        socket.emit('tap:result', {
          success: true,
          tapsProcessed: taps,
          tokensEarned: result.earnedTokens!,
          newLevel: result.newLevel,
          dailyTapsLeft: user.dailyTapsLeft,
          levelMultiplier: (user as any).calculateLevelMultiplier()
        });

        // Emit balance update
        socket.emit('balance:update', {
          tokenBalance: user.tokenBalance,
          chipBalance: user.chipBalance,
          stakedAmount: user.stakedAmount
        });

        // Emit level update if level changed
        if (result.newLevel) {
          socket.emit('level:update', {
            newLevel: user.level,
            tapsToNext: (user as any).getTapsRequiredForNextLevel(),
            multiplier: (user as any).calculateLevelMultiplier()
          });
          
          // Broadcast level up to user's room (for potential UI celebrations)
          io.to(`user:${userId}`).emit('level:celebration', {
            level: user.level,
            walletAddress: (socket as any).user?.walletAddress
          });
        }

      } catch (error) {
        console.error('Socket tap processing error:', error);
        
        await logSocketAction((socket as any).user?.userId!, sessionId, 'tap', {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
          processingTime: Date.now() - startTime
        }, {}, socket);

        socket.emit('error', {
          message: 'Server error during tap processing',
          code: 'SERVER_ERROR'
        });
      }
    });

// Lucky wheel events
socket.on('wheel:spin', async (data, callback) => {
  try {
    const { betAmount, selectedSegments, userSeed } = data;
    // Placeholder for using socket method to interact with WheelController
    // Ensure you have WheelController methods exposed for socket usage
    const result = await WheelController.spinWheelViaSocket((socket as any).user, betAmount, selectedSegments, userSeed);
    callback({ success: true, result });
  } catch (error) {
    callback({ success: false, error: (error as Error).message || 'Unknown error during wheel spin' });
  }
});

    // Staking events (Milestone 4)
    socket.on('staking:join', async (data, callback) => {
      try {
        const { poolType, amount } = data;
        const result = await StakingController.joinStakingPoolViaSocket((socket as any).user, poolType, amount);
        callback({ success: true, result });
        
        // Emit balance update
        socket.emit('balance:update', {
          tokenBalance: result.userStats.tokenBalance,
          stakedAmount: result.userStats.stakedAmount
        });
      } catch (error) {
        callback({ success: false, error: (error as Error).message || 'Unknown error during staking' });
      }
    });
    
    socket.on('staking:withdraw', async (data, callback) => {
      try {
        const { stakingPoolId, isEarlyWithdrawal } = data;
        const result = await StakingController.withdrawFromStakingViaSocket((socket as any).user, stakingPoolId, isEarlyWithdrawal);
        callback({ success: true, result });
        
        // Emit balance update
        socket.emit('balance:update', {
          tokenBalance: result.userStats.tokenBalance,
          stakedAmount: result.userStats.stakedAmount
        });
      } catch (error) {
        callback({ success: false, error: (error as Error).message || 'Unknown error during withdrawal' });
      }
    });
    
    socket.on('staking:positions', async (callback) => {
      try {
        const positions = await StakingController.getUserStakingPositionsViaSocket((socket as any).user);
        callback({ success: true, positions });
      } catch (error) {
        callback({ success: false, error: (error as Error).message || 'Unknown error fetching positions' });
      }
    });

    // User status request
    socket.on('user:status', async () => {
      try {
        const userId = (socket as any).user?.userId;
        if (!userId) {
          socket.emit('error', { message: 'Authentication required' });
          return;
        }

        const user = await User.findById(userId);
        if (!user) {
          socket.emit('error', { message: 'User not found' });
          return;
        }

        // Reset daily limits if needed
        (user as any).resetDailyLimits();
        await user.save();

        socket.emit('balance:update', {
          tokenBalance: user.tokenBalance,
          stakedAmount: user.stakedAmount
        });

        socket.emit('level:update', {
          newLevel: user.level,
          tapsToNext: (user as any).getTapsRequiredForNextLevel(),
          multiplier: (user as any).calculateLevelMultiplier()
        });

        socket.emit('user:stats', {
          level: user.level,
          totalTaps: user.totalTaps,
          dailyTapsLeft: user.dailyTapsLeft,
          referralCount: user.referralCount,
          canWithdraw: (user as any).canWithdraw()
        });

      } catch (error) {
        console.error('Socket user status error:', error);
        socket.emit('error', { message: 'Failed to fetch user status' });
      }
    });

    socket.on('disconnect', async () => {
      console.log(`User disconnected: ${(socket as any).user?.walletAddress} (${socket.id})`);
      
      // Update session end time
      try {
        const session = await Session.findOne({ sessionId });
        if (session) {
          const endTime = new Date();
          const duration = Math.floor((endTime.getTime() - session.startTime.getTime()) / 1000);
          
          await Session.updateOne(
            { sessionId },
            {
              endTime,
              duration,
              isActive: false
            }
          );
        }
      } catch (error) {
        console.error('Failed to update session on disconnect:', error);
      }
    });
  });
};

// Helper function to log socket actions
async function logSocketAction(
  userId: string,
  sessionId: string,
  action: string,
  result: any,
  gameData: any,
  socket: any
) {
  try {
    await UserAction.create({
      userId,
      sessionId,
      action,
      timestamp: new Date(),
      ipAddress: socket.handshake.address,
      userAgent: socket.handshake.headers['user-agent'] || 'unknown',
      gameData,
      result,
      metadata: {
        deviceType: socket.handshake.headers['x-device-type'],
        browserName: socket.handshake.headers['x-browser-name'],
        osName: socket.handshake.headers['x-os-name'],
        screenResolution: socket.handshake.headers['x-screen-resolution'],
        timezone: socket.handshake.headers['x-timezone']
      }
    });
  } catch (error) {
    console.error('Failed to log socket action:', error);
  }
}

// Helper function to update session activity
async function updateSocketSession(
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
        }
      }
    );
  } catch (error) {
    console.error('Failed to update socket session:', error);
  }
}
