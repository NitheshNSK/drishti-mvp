"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const ChipPackageSchema = new mongoose_1.Schema({
    packageId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    name: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true
    },
    tokenCost: {
        type: Number,
        required: true,
        min: 0
    },
    chipReward: {
        type: Number,
        required: true,
        min: 0
    },
    bonusChips: {
        type: Number,
        default: 0,
        min: 0
    },
    totalChips: {
        type: Number,
        required: true
    },
    discount: {
        type: Number,
        default: 0,
        min: 0,
        max: 100
    },
    category: {
        type: String,
        enum: ['starter', 'value', 'premium', 'mega', 'special'],
        default: 'starter'
    },
    isActive: {
        type: Boolean,
        default: true
    },
    isPopular: {
        type: Boolean,
        default: false
    },
    isBestValue: {
        type: Boolean,
        default: false
    },
    levelRequirement: {
        type: Number,
        default: 1,
        min: 1
    },
    purchaseLimit: {
        daily: {
            type: Number,
            default: 0
        },
        weekly: {
            type: Number,
            default: 0
        },
        total: {
            type: Number,
            default: 0
        }
    },
    validFrom: {
        type: Date,
        default: Date.now
    },
    validUntil: {
        type: Date,
        default: null
    },
    displayOrder: {
        type: Number,
        default: 0
    },
    icon: {
        type: String,
        default: '💎'
    },
    tags: [{
            type: String
        }],
    createdBy: {
        type: String,
        required: true
    },
    lastModifiedBy: {
        type: String,
        default: null
    }
}, {
    timestamps: true
});
ChipPackageSchema.index({ packageId: 1 });
ChipPackageSchema.index({ isActive: 1, displayOrder: 1 });
ChipPackageSchema.index({ category: 1, isActive: 1 });
ChipPackageSchema.index({ validFrom: 1, validUntil: 1 });
ChipPackageSchema.virtual('valueRatio').get(function () {
    return this.totalChips / this.tokenCost;
});
ChipPackageSchema.methods.isAvailable = function () {
    if (!this.isActive)
        return false;
    const now = new Date();
    if (this.validFrom && now < this.validFrom)
        return false;
    if (this.validUntil && now > this.validUntil)
        return false;
    return true;
};
ChipPackageSchema.methods.canUserPurchase = function (userLevel) {
    return this.isAvailable() && userLevel >= this.levelRequirement;
};
ChipPackageSchema.methods.calculateSavings = function () {
    const baseValue = this.totalChips;
    const actualCost = this.tokenCost;
    return Math.max(0, baseValue - actualCost);
};
ChipPackageSchema.statics.getActivePackages = function (userLevel = 1) {
    return this.find({
        isActive: true,
        levelRequirement: { $lte: userLevel },
        $or: [
            { validUntil: null },
            { validUntil: { $gte: new Date() } }
        ],
        validFrom: { $lte: new Date() }
    }).sort({ displayOrder: 1, tokenCost: 1 });
};
ChipPackageSchema.statics.getFeaturedPackages = function (userLevel = 1) {
    return this.find({
        isActive: true,
        levelRequirement: { $lte: userLevel },
        $and: [
            {
                $or: [
                    { isPopular: true },
                    { isBestValue: true }
                ]
            },
            {
                $or: [
                    { validUntil: null },
                    { validUntil: { $gte: new Date() } }
                ]
            }
        ],
        validFrom: { $lte: new Date() }
    }).sort({ displayOrder: 1 });
};
exports.default = (0, mongoose_1.model)('ChipPackage', ChipPackageSchema);
//# sourceMappingURL=ChipPackage.js.map