"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initializeSocketHandlers = void 0;
const auth_1 = require("../middleware/auth");
const User_1 = __importDefault(require("../models/User"));
const Transaction_1 = __importDefault(require("../models/Transaction"));
const Analytics_1 = require("../models/Analytics");
const wheel_1 = require("../controllers/wheel");
const staking_1 = require("../controllers/staking");
const uuid_1 = require("uuid");
const initializeSocketHandlers = (io) => {
    io.use(auth_1.authenticateSocket);
    io.on('connection', async (socket) => {
        console.log(`User connected: ${socket.user?.walletAddress} (${socket.id})`);
        socket.join(`user:${socket.user?.userId}`);
        const sessionId = (0, uuid_1.v4)();
        socket.sessionId = sessionId;
        try {
            await Analytics_1.Session.findOneAndUpdate({ userId: socket.user.userId, isActive: true }, {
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
            }, { upsert: true });
        }
        catch (error) {
            console.error('Failed to create session:', error);
        }
        socket.on('tap:perform', async (data) => {
            const startTime = Date.now();
            try {
                const { taps } = data;
                const userId = socket.user?.userId;
                if (!userId) {
                    socket.emit('error', { message: 'Authentication required', code: 'AUTH_REQUIRED' });
                    return;
                }
                if (!taps || typeof taps !== 'number' || taps <= 0 || taps > 50) {
                    socket.emit('error', {
                        message: 'Invalid tap count (must be 1-50 per request)',
                        code: 'INVALID_INPUT'
                    });
                    return;
                }
                const user = await User_1.default.findById(userId);
                if (!user) {
                    socket.emit('error', { message: 'User not found', code: 'USER_NOT_FOUND' });
                    return;
                }
                user.resetDailyLimits();
                const levelBefore = user.level;
                const balanceBefore = user.tokenBalance;
                const result = user.processTaps(taps);
                if (!result.success) {
                    socket.emit('tap:result', {
                        success: false,
                        message: result.message,
                        userStats: {
                            level: user.level,
                            totalTaps: user.totalTaps,
                            dailyTapsLeft: user.dailyTapsLeft,
                            tokenBalance: user.tokenBalance,
                            tapsToNextLevel: user.getTapsRequiredForNextLevel()
                        }
                    });
                    return;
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
                await logSocketAction(userId, sessionId, 'tap', {
                    success: true,
                    processingTime: Date.now() - startTime
                }, {
                    tapsCount: taps,
                    levelBefore,
                    levelAfter: user.level,
                    tokensEarned: result.earnedTokens,
                    balanceBefore,
                    balanceAfter: user.tokenBalance
                }, socket);
                await updateSocketSession(sessionId, userId, {
                    tapsPerformed: taps,
                    tokensEarned: result.earnedTokens,
                    levelsGained: result.newLevel ? 1 : 0
                });
                socket.emit('tap:result', {
                    success: true,
                    tapsProcessed: taps,
                    tokensEarned: result.earnedTokens,
                    newLevel: result.newLevel,
                    dailyTapsLeft: user.dailyTapsLeft,
                    levelMultiplier: user.calculateLevelMultiplier()
                });
                socket.emit('balance:update', {
                    tokenBalance: user.tokenBalance,
                    chipBalance: user.chipBalance,
                    stakedAmount: user.stakedAmount
                });
                if (result.newLevel) {
                    socket.emit('level:update', {
                        newLevel: user.level,
                        tapsToNext: user.getTapsRequiredForNextLevel(),
                        multiplier: user.calculateLevelMultiplier()
                    });
                    io.to(`user:${userId}`).emit('level:celebration', {
                        level: user.level,
                        walletAddress: socket.user?.walletAddress
                    });
                }
            }
            catch (error) {
                console.error('Socket tap processing error:', error);
                await logSocketAction(socket.user?.userId, sessionId, 'tap', {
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
        socket.on('wheel:spin', async (data, callback) => {
            try {
                const { betAmount, selectedSegments, userSeed } = data;
                const result = await wheel_1.WheelController.spinWheelViaSocket(socket.user, betAmount, selectedSegments, userSeed);
                callback({ success: true, result });
            }
            catch (error) {
                callback({ success: false, error: error.message || 'Unknown error during wheel spin' });
            }
        });
        socket.on('staking:join', async (data, callback) => {
            try {
                const { poolType, amount } = data;
                const result = await staking_1.StakingController.joinStakingPoolViaSocket(socket.user, poolType, amount);
                callback({ success: true, result });
                socket.emit('balance:update', {
                    tokenBalance: result.userStats.tokenBalance,
                    stakedAmount: result.userStats.stakedAmount
                });
            }
            catch (error) {
                callback({ success: false, error: error.message || 'Unknown error during staking' });
            }
        });
        socket.on('staking:withdraw', async (data, callback) => {
            try {
                const { stakingPoolId, isEarlyWithdrawal } = data;
                const result = await staking_1.StakingController.withdrawFromStakingViaSocket(socket.user, stakingPoolId, isEarlyWithdrawal);
                callback({ success: true, result });
                socket.emit('balance:update', {
                    tokenBalance: result.userStats.tokenBalance,
                    stakedAmount: result.userStats.stakedAmount
                });
            }
            catch (error) {
                callback({ success: false, error: error.message || 'Unknown error during withdrawal' });
            }
        });
        socket.on('staking:positions', async (callback) => {
            try {
                const positions = await staking_1.StakingController.getUserStakingPositionsViaSocket(socket.user);
                callback({ success: true, positions });
            }
            catch (error) {
                callback({ success: false, error: error.message || 'Unknown error fetching positions' });
            }
        });
        socket.on('user:status', async () => {
            try {
                const userId = socket.user?.userId;
                if (!userId) {
                    socket.emit('error', { message: 'Authentication required' });
                    return;
                }
                const user = await User_1.default.findById(userId);
                if (!user) {
                    socket.emit('error', { message: 'User not found' });
                    return;
                }
                user.resetDailyLimits();
                await user.save();
                socket.emit('balance:update', {
                    tokenBalance: user.tokenBalance,
                    stakedAmount: user.stakedAmount
                });
                socket.emit('level:update', {
                    newLevel: user.level,
                    tapsToNext: user.getTapsRequiredForNextLevel(),
                    multiplier: user.calculateLevelMultiplier()
                });
                socket.emit('user:stats', {
                    level: user.level,
                    totalTaps: user.totalTaps,
                    dailyTapsLeft: user.dailyTapsLeft,
                    referralCount: user.referralCount,
                    canWithdraw: user.canWithdraw()
                });
            }
            catch (error) {
                console.error('Socket user status error:', error);
                socket.emit('error', { message: 'Failed to fetch user status' });
            }
        });
        socket.on('disconnect', async () => {
            console.log(`User disconnected: ${socket.user?.walletAddress} (${socket.id})`);
            try {
                const session = await Analytics_1.Session.findOne({ sessionId });
                if (session) {
                    const endTime = new Date();
                    const duration = Math.floor((endTime.getTime() - session.startTime.getTime()) / 1000);
                    await Analytics_1.Session.updateOne({ sessionId }, {
                        endTime,
                        duration,
                        isActive: false
                    });
                }
            }
            catch (error) {
                console.error('Failed to update session on disconnect:', error);
            }
        });
    });
};
exports.initializeSocketHandlers = initializeSocketHandlers;
async function logSocketAction(userId, sessionId, action, result, gameData, socket) {
    try {
        await Analytics_1.UserAction.create({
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
    }
    catch (error) {
        console.error('Failed to log socket action:', error);
    }
}
async function updateSocketSession(sessionId, userId, activity) {
    try {
        await Analytics_1.Session.findOneAndUpdate({ sessionId, userId }, {
            $inc: {
                actions: 1,
                'gameActivity.tapsPerformed': activity.tapsPerformed || 0,
                'gameActivity.tokensEarned': activity.tokensEarned || 0,
                'gameActivity.levelsGained': activity.levelsGained || 0
            }
        });
    }
    catch (error) {
        console.error('Failed to update socket session:', error);
    }
}
//# sourceMappingURL=gameSocket.js.map