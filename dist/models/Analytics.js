"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Session = exports.DailyStats = exports.UserAction = void 0;
const mongoose_1 = require("mongoose");
const UserActionSchema = new mongoose_1.Schema({
    userId: {
        type: String,
        required: true,
        index: true
    },
    sessionId: {
        type: String,
        required: true,
        index: true
    },
    action: {
        type: String,
        required: true,
        enum: ['login', 'logout', 'tap', 'spin', 'stake', 'unstake', 'withdraw', 'referral', 'signup', 'view_page', 'api_call', 'daily_claim', 'challenge_claim'],
        index: true
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    },
    ipAddress: {
        type: String,
        required: true
    },
    userAgent: {
        type: String,
        required: true
    },
    gameData: {
        tapsCount: { type: Number },
        levelBefore: { type: Number },
        levelAfter: { type: Number },
        tokensEarned: { type: Number },
        betAmount: { type: Number },
        spinResult: { type: String },
        winAmount: { type: Number },
        wheelSegment: { type: String },
        poolType: { type: String },
        stakeAmount: { type: Number },
        duration: { type: Number },
        balanceBefore: { type: Number },
        balanceAfter: { type: Number }
    },
    result: {
        success: { type: Boolean, required: true },
        error: { type: String },
        processingTime: { type: Number }
    },
    metadata: {
        deviceType: { type: String },
        browserName: { type: String },
        osName: { type: String },
        screenResolution: { type: String },
        timezone: { type: String },
        referrer: { type: String },
        pageUrl: { type: String }
    }
}, {
    timestamps: true
});
UserActionSchema.index({ userId: 1, timestamp: -1 });
UserActionSchema.index({ action: 1, timestamp: -1 });
UserActionSchema.index({ sessionId: 1 });
UserActionSchema.index({ timestamp: -1 });
UserActionSchema.index({ 'result.success': 1, timestamp: -1 });
const DailyStatsSchema = new mongoose_1.Schema({
    date: {
        type: Date,
        required: true,
        unique: true,
        index: true
    },
    totalUsers: { type: Number, default: 0 },
    newUsers: { type: Number, default: 0 },
    activeUsers: { type: Number, default: 0 },
    totalTaps: { type: Number, default: 0 },
    totalSpins: { type: Number, default: 0 },
    totalTokensEarned: { type: Number, default: 0 },
    totalTokensSpent: { type: Number, default: 0 },
    totalWithdrawals: { type: Number, default: 0 },
    averageSessionTime: { type: Number, default: 0 },
    topCountries: [{ country: String, count: Number }],
    topDevices: [{ device: String, count: Number }],
    gameStats: {
        tapToEarn: {
            players: { type: Number, default: 0 },
            totalTaps: { type: Number, default: 0 },
            averageLevel: { type: Number, default: 0 },
            tokensDistributed: { type: Number, default: 0 }
        },
        luckyWheel: {
            players: { type: Number, default: 0 },
            totalSpins: { type: Number, default: 0 },
            totalBets: { type: Number, default: 0 },
            totalWinnings: { type: Number, default: 0 },
            houseEdge: { type: Number, default: 0 }
        }
    },
    stakingStats: {
        totalStaked: { type: Number, default: 0 },
        activeStakers: { type: Number, default: 0 },
        rewardsDistributed: { type: Number, default: 0 },
        poolsUtilization: [{ pool: String, staked: Number, users: Number }]
    }
}, {
    timestamps: true
});
const SessionSchema = new mongoose_1.Schema({
    sessionId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    userId: {
        type: String,
        required: true,
        index: true
    },
    startTime: {
        type: Date,
        default: Date.now,
        index: true
    },
    endTime: {
        type: Date,
        index: true
    },
    duration: {
        type: Number
    },
    ipAddress: {
        type: String,
        required: true
    },
    userAgent: {
        type: String,
        required: true
    },
    device: {
        type: { type: String },
        os: { type: String },
        browser: { type: String }
    },
    actions: {
        type: Number,
        default: 0
    },
    pagesViewed: [{
            page: String,
            timestamp: { type: Date, default: Date.now },
            timeSpent: Number
        }],
    gameActivity: {
        tapsPerformed: { type: Number, default: 0 },
        spinsPerformed: { type: Number, default: 0 },
        tokensEarned: { type: Number, default: 0 },
        levelsGained: { type: Number, default: 0 }
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});
SessionSchema.index({ userId: 1, startTime: -1 });
SessionSchema.index({ isActive: 1 });
SessionSchema.index({ startTime: -1 });
exports.UserAction = (0, mongoose_1.model)('UserAction', UserActionSchema);
exports.DailyStats = (0, mongoose_1.model)('DailyStats', DailyStatsSchema);
exports.Session = (0, mongoose_1.model)('Session', SessionSchema);
exports.default = {
    UserAction: exports.UserAction,
    DailyStats: exports.DailyStats,
    Session: exports.Session
};
//# sourceMappingURL=Analytics.js.map