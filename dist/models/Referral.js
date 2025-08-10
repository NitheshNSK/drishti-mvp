"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const ReferralSchema = new mongoose_1.Schema({
    referrerWallet: {
        type: String,
        required: true,
        lowercase: true,
        index: true
    },
    referredWallet: {
        type: String,
        required: true,
        lowercase: true,
        index: true
    },
    deviceHash: {
        type: String,
        required: true,
        index: true
    },
    referralBonusGiven: {
        type: Boolean,
        default: false
    },
    referralTapsCompleted: {
        type: Number,
        default: 0,
        min: 0
    },
    signupBonusGiven: {
        type: Boolean,
        default: false
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    }
}, {
    timestamps: true
});
ReferralSchema.index({ referrerWallet: 1, referredWallet: 1 }, { unique: true });
ReferralSchema.index({ deviceHash: 1 }, { unique: true });
ReferralSchema.index({ referredWallet: 1 });
ReferralSchema.index({ timestamp: -1 });
ReferralSchema.methods.isEligibleForBonus = function () {
    const minTaps = parseInt(process.env.MIN_REFERRAL_TAPS || '100');
    return !this.referralBonusGiven && this.referralTapsCompleted >= minTaps;
};
ReferralSchema.methods.canClaimSignupBonus = function () {
    return !this.signupBonusGiven;
};
exports.default = (0, mongoose_1.model)('Referral', ReferralSchema);
//# sourceMappingURL=Referral.js.map