"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const ChallengeSchema = new mongoose_1.Schema({
    userId: {
        type: String,
        required: true,
        index: true
    },
    challengeId: {
        type: String,
        required: true,
        index: true
    },
    type: {
        type: String,
        required: true,
        enum: ['tap_challenge', 'wheel_challenge', 'daily_claim', 'special_event']
    },
    gameType: {
        type: String,
        required: true,
        enum: ['tap-to-earn', 'lucky-wheel', 'both']
    },
    title: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true
    },
    requirements: {
        target: {
            type: Number,
            required: true
        },
        current: {
            type: Number,
            default: 0
        },
        condition: {
            type: String,
            required: true,
            enum: ['tap_count', 'spin_count', 'win_count', 'tokens_earned', 'level_reached', 'daily_login']
        }
    },
    rewards: {
        tokens: {
            type: Number,
            default: 0
        },
        chips: {
            type: Number,
            default: 0
        },
        experience: {
            type: Number,
            default: 0
        },
        special: {
            type: String,
            default: null
        }
    },
    status: {
        type: String,
        enum: ['active', 'completed', 'claimed', 'expired'],
        default: 'active'
    },
    expiresAt: {
        type: Date,
        required: true
    },
    completedAt: {
        type: Date,
        default: null
    },
    claimedAt: {
        type: Date,
        default: null
    },
    difficulty: {
        type: String,
        enum: ['easy', 'medium', 'hard', 'legendary'],
        default: 'easy'
    },
    isDaily: {
        type: Boolean,
        default: true
    },
    streakDay: {
        type: Number,
        default: 1
    }
}, {
    timestamps: true
});
ChallengeSchema.index({ userId: 1, type: 1 });
ChallengeSchema.index({ userId: 1, status: 1 });
ChallengeSchema.index({ expiresAt: 1 });
ChallengeSchema.index({ challengeId: 1, userId: 1 }, { unique: true });
ChallengeSchema.methods.updateProgress = function (progress) {
    if (this.status !== 'active')
        return false;
    this.requirements.current = Math.min(this.requirements.current + progress, this.requirements.target);
    if (this.requirements.current >= this.requirements.target && this.status === 'active') {
        this.status = 'completed';
        this.completedAt = new Date();
        return true;
    }
    return false;
};
ChallengeSchema.methods.canClaim = function () {
    return this.status === 'completed' && !this.claimedAt;
};
ChallengeSchema.methods.claimRewards = function () {
    if (!this.canClaim())
        return null;
    this.status = 'claimed';
    this.claimedAt = new Date();
    return {
        tokens: this.rewards.tokens,
        chips: this.rewards.chips,
        experience: this.rewards.experience,
        special: this.rewards.special
    };
};
ChallengeSchema.methods.isExpired = function () {
    return new Date() > this.expiresAt;
};
exports.default = (0, mongoose_1.model)('Challenge', ChallengeSchema);
//# sourceMappingURL=Challenge.js.map