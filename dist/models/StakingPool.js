"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const StakingPoolSchema = new mongoose_1.Schema({
    userId: {
        type: String,
        required: true,
        index: true
    },
    poolType: {
        type: String,
        required: true,
        enum: ['starter', 'growth', 'power', 'vip'],
        index: true
    },
    stakedAmount: {
        type: Number,
        required: true,
        min: 0
    },
    apy: {
        type: Number,
        required: true,
        min: 0
    },
    lockPeriod: {
        type: Number,
        required: true,
        min: 0
    },
    stakeStart: {
        type: Date,
        required: true,
        default: Date.now
    },
    stakeEnd: {
        type: Date,
        required: true
    },
    rewardsEarned: {
        type: Number,
        default: 0,
        min: 0
    },
    status: {
        type: String,
        enum: ['active', 'completed', 'withdrawn', 'early_withdrawal'],
        default: 'active',
        index: true
    }
}, {
    timestamps: true
});
StakingPoolSchema.index({ userId: 1, status: 1 });
StakingPoolSchema.index({ poolType: 1, status: 1 });
StakingPoolSchema.index({ stakeEnd: 1, status: 1 });
StakingPoolSchema.methods.calculateRewards = function () {
    const now = new Date();
    const elapsedTime = Math.min(now.getTime(), this.stakeEnd.getTime()) - this.stakeStart.getTime();
    const elapsedDays = elapsedTime / (1000 * 60 * 60 * 24);
    const weeklyAPY = this.apy / 52;
    const dailyAPY = weeklyAPY / 7;
    return (this.stakedAmount * dailyAPY * elapsedDays) / 100;
};
StakingPoolSchema.methods.isMatured = function () {
    return new Date() >= this.stakeEnd;
};
StakingPoolSchema.methods.canEarlyWithdraw = function () {
    return this.poolType === 'starter' || this.lockPeriod === 0;
};
StakingPoolSchema.pre('save', function (next) {
    if (this.isNew) {
        const stakeEnd = new Date(this.stakeStart);
        stakeEnd.setDate(stakeEnd.getDate() + this.lockPeriod);
        this.stakeEnd = stakeEnd;
    }
    next();
});
exports.default = (0, mongoose_1.model)('StakingPool', StakingPoolSchema);
//# sourceMappingURL=StakingPool.js.map