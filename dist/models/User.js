"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const UserSchema = new mongoose_1.Schema({
    walletAddress: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        index: true
    },
    level: {
        type: Number,
        default: 1,
        min: 1,
        max: 50
    },
    totalTaps: {
        type: Number,
        default: 0,
        min: 0
    },
    dailyTapsLeft: {
        type: Number,
        default: parseInt(process.env.DAILY_TAP_LIMIT || '2000'),
        min: 0
    },
    tokenBalance: {
        type: Number,
        default: 0,
        min: 0
    },
    stakedAmount: {
        type: Number,
        default: 0,
        min: 0
    },
    dailySpinsLeft: {
        type: Number,
        default: parseInt(process.env.DAILY_SPIN_LIMIT || '10'),
        min: 0
    },
    totalSpins: {
        type: Number,
        default: 0,
        min: 0
    },
    weeklyWithdrawnAmount: {
        type: Number,
        default: 0,
        min: 0
    },
    lastWithdrawal: {
        type: Date,
        default: null
    },
    lastResetTime: {
        type: Date,
        default: Date.now
    },
    deviceHash: {
        type: String,
        sparse: true,
        index: true
    },
    referredBy: {
        type: String,
        sparse: true,
        index: true
    },
    referralCount: {
        type: Number,
        default: 0,
        min: 0
    },
    isActive: {
        type: Boolean,
        default: true
    },
    isBanned: {
        type: Boolean,
        default: false
    },
    chipBalance: {
        type: Number,
        default: 0,
        min: 0
    }
}, {
    timestamps: true
});
UserSchema.index({ walletAddress: 1 });
UserSchema.index({ level: 1 });
UserSchema.index({ deviceHash: 1 });
UserSchema.index({ referredBy: 1 });
UserSchema.index({ lastResetTime: 1 });
UserSchema.methods.calculateLevelMultiplier = function () {
    const maxLevel = parseInt(process.env.MAX_LEVEL || '50');
    const maxMultiplier = parseFloat(process.env.MAX_LEVEL_MULTIPLIER || '5.0');
    if (this.level >= maxLevel) {
        return maxMultiplier;
    }
    const multiplierIncrease = (maxMultiplier - 1.0) / (maxLevel - 1);
    return 1.0 + (this.level - 1) * multiplierIncrease;
};
UserSchema.methods.getTapsRequiredForNextLevel = function () {
    const currentLevel = this.level;
    if (currentLevel >= parseInt(process.env.MAX_LEVEL || '50')) {
        return 0;
    }
    const nextLevelTotalTaps = this.calculateTotalTapsForLevel(currentLevel + 1);
    return nextLevelTotalTaps - this.totalTaps;
};
UserSchema.methods.calculateTotalTapsForLevel = function (level) {
    if (level <= 1)
        return 0;
    let totalTaps = 0;
    for (let i = 2; i <= level; i++) {
        const baseTaps = 100;
        const increase = 50 * (i - 2);
        totalTaps += baseTaps + increase;
    }
    return totalTaps;
};
UserSchema.methods.checkLevelUp = function () {
    const currentLevel = this.level;
    const maxLevel = parseInt(process.env.MAX_LEVEL || '50');
    if (currentLevel >= maxLevel)
        return false;
    const nextLevelRequiredTaps = this.calculateTotalTapsForLevel(currentLevel + 1);
    if (this.totalTaps >= nextLevelRequiredTaps) {
        this.level = currentLevel + 1;
        return true;
    }
    return false;
};
UserSchema.methods.canWithdraw = function () {
    const weeklyLimit = parseInt(process.env.WEEKLY_WITHDRAWAL_LIMIT || '1000');
    const now = new Date();
    if (this.lastWithdrawal) {
        const daysSinceLastWithdrawal = Math.floor((now.getTime() - this.lastWithdrawal.getTime()) / (1000 * 60 * 60 * 24));
        if (daysSinceLastWithdrawal < 7) {
            const timeLeft = (7 - daysSinceLastWithdrawal) * 24 * 60 * 60 * 1000;
            return {
                canWithdraw: false,
                reason: 'Weekly withdrawal limit: Must wait 7 days between withdrawals',
                timeLeft
            };
        }
    }
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    if (this.lastWithdrawal && this.lastWithdrawal >= weekStart && this.weeklyWithdrawnAmount >= weeklyLimit) {
        return {
            canWithdraw: false,
            reason: `Weekly withdrawal limit of ${weeklyLimit} $DRISHTI exceeded`
        };
    }
    return { canWithdraw: true };
};
UserSchema.methods.resetDailyLimits = function () {
    const now = new Date();
    const lastReset = this.lastResetTime;
    const hoursSinceReset = Math.floor((now.getTime() - lastReset.getTime()) / (1000 * 60 * 60));
    if (hoursSinceReset >= 24) {
        this.dailyTapsLeft = parseInt(process.env.DAILY_TAP_LIMIT || '2000');
        this.dailySpinsLeft = parseInt(process.env.DAILY_SPIN_LIMIT || '10');
        this.lastResetTime = now;
    }
};
UserSchema.methods.processTaps = function (taps) {
    if (this.dailyTapsLeft < taps) {
        return { success: false, message: 'Tap limit exceeded for the day' };
    }
    const levelMultiplier = this.calculateLevelMultiplier();
    const baseReward = parseFloat(process.env.BASE_TAP_REWARD || '0.001');
    const earnedTokens = taps * baseReward * levelMultiplier;
    this.totalTaps += taps;
    this.dailyTapsLeft -= taps;
    this.tokenBalance += earnedTokens;
    let newLevel;
    if (this.checkLevelUp()) {
        newLevel = this.level;
    }
    return { success: true, message: 'Taps processed successfully', earnedTokens, newLevel };
};
exports.default = (0, mongoose_1.model)('User', UserSchema);
//# sourceMappingURL=User.js.map