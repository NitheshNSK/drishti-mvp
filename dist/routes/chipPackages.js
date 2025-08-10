"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const ChipPackage_1 = __importDefault(require("../models/ChipPackage"));
const router = (0, express_1.Router)();
router.get('/', auth_1.authenticateAdmin, async (req, res) => {
    try {
        const packages = await ChipPackage_1.default.find({ isActive: true }).sort({ displayOrder: 1 });
        res.status(200).json({
            success: true,
            data: packages,
            message: 'Chip packages retrieved successfully'
        });
    }
    catch (error) {
        console.error('Get chip packages error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error fetching chip packages'
        });
    }
});
router.post('/', auth_1.authenticateAdmin, async (req, res) => {
    try {
        const { packageId, name, description, tokenCost, chipReward, bonusChips, totalChips, discount, category, isActive, isPopular, isBestValue, levelRequirement, purchaseLimit, validFrom, validUntil, displayOrder, icon, tags, createdBy } = req.body;
        const existingPackage = await ChipPackage_1.default.findOne({ packageId });
        if (existingPackage) {
            return res.status(400).json({
                success: false,
                message: 'Package ID already exists'
            });
        }
        const chipPackage = await ChipPackage_1.default.create({
            packageId,
            name,
            description,
            tokenCost,
            chipReward,
            bonusChips,
            totalChips,
            discount,
            category,
            isActive,
            isPopular,
            isBestValue,
            levelRequirement,
            purchaseLimit,
            validFrom,
            validUntil,
            displayOrder,
            icon,
            tags,
            createdBy
        });
        res.status(201).json({
            success: true,
            data: chipPackage,
            message: 'Chip package created successfully'
        });
    }
    catch (error) {
        console.error('Create chip package error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error creating chip package'
        });
    }
});
router.put('/:packageId', auth_1.authenticateAdmin, async (req, res) => {
    try {
        const { packageId } = req.params;
        const { name, description, tokenCost, chipReward, bonusChips, totalChips, discount, category, isActive, isPopular, isBestValue, levelRequirement, purchaseLimit, validFrom, validUntil, displayOrder, icon, tags, lastModifiedBy } = req.body;
        const updatedPackage = await ChipPackage_1.default.findOneAndUpdate({ packageId }, {
            name,
            description,
            tokenCost,
            chipReward,
            bonusChips,
            totalChips,
            discount,
            category,
            isActive,
            isPopular,
            isBestValue,
            levelRequirement,
            purchaseLimit,
            validFrom,
            validUntil,
            displayOrder,
            icon,
            tags,
            lastModifiedBy
        }, { new: true });
        if (!updatedPackage) {
            return res.status(404).json({
                success: false,
                message: 'Chip package not found'
            });
        }
        res.status(200).json({
            success: true,
            data: updatedPackage,
            message: 'Chip package updated successfully'
        });
    }
    catch (error) {
        console.error('Update chip package error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error updating chip package'
        });
    }
});
router.delete('/:packageId', auth_1.authenticateAdmin, async (req, res) => {
    try {
        const { packageId } = req.params;
        const deletedPackage = await ChipPackage_1.default.findOneAndUpdate({ packageId }, { isActive: false }, { new: true });
        if (!deletedPackage) {
            return res.status(404).json({
                success: false,
                message: 'Chip package not found'
            });
        }
        res.status(200).json({
            success: true,
            data: deletedPackage,
            message: 'Chip package deleted successfully'
        });
    }
    catch (error) {
        console.error('Delete chip package error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error deleting chip package'
        });
    }
});
exports.default = router;
//# sourceMappingURL=chipPackages.js.map