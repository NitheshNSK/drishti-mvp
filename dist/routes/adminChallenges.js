"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const Challenge_1 = __importDefault(require("../models/Challenge"));
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.post('/', auth_1.authenticateAdmin, async (req, res) => {
    try {
        const newChallenge = new Challenge_1.default(req.body);
        await newChallenge.save();
        res.status(201).json({ success: true, data: newChallenge, message: 'Challenge created successfully' });
    }
    catch (error) {
        console.error('Create challenge error:', error);
        res.status(500).json({ success: false, message: 'Server error creating challenge' });
    }
});
router.put('/:id', auth_1.authenticateAdmin, async (req, res) => {
    try {
        const updatedChallenge = await Challenge_1.default.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!updatedChallenge) {
            return res.status(404).json({ success: false, message: 'Challenge not found' });
        }
        res.status(200).json({ success: true, data: updatedChallenge, message: 'Challenge updated successfully' });
    }
    catch (error) {
        console.error('Update challenge error:', error);
        res.status(500).json({ success: false, message: 'Server error updating challenge' });
    }
});
router.delete('/:id', auth_1.authenticateAdmin, async (req, res) => {
    try {
        const deactivatedChallenge = await Challenge_1.default.findByIdAndUpdate(req.params.id, { status: 'expired' }, { new: true });
        if (!deactivatedChallenge) {
            return res.status(404).json({ success: false, message: 'Challenge not found' });
        }
        res.status(200).json({ success: true, data: deactivatedChallenge, message: 'Challenge deactivated successfully' });
    }
    catch (error) {
        console.error('Deactivate challenge error:', error);
        res.status(500).json({ success: false, message: 'Server error deactivating challenge' });
    }
});
exports.default = router;
//# sourceMappingURL=adminChallenges.js.map