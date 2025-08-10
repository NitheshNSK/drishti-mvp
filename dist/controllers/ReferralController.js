"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReferralController = void 0;
const Referral_1 = __importDefault(require("../models/Referral"));
class ReferralController {
    static async processReferralBonus(req, res) {
        const { referredWallet } = req.body;
        try {
            const referral = await Referral_1.default.findOne({ referredWallet });
            if (!referral) {
                return res.status(404).json({
                    success: false,
                    message: 'Referral not found.'
                });
            }
            if (referral.isEligibleForBonus()) {
                referral.referralBonusGiven = true;
                await referral.save();
                return res.status(200).json({
                    success: true,
                    message: 'Referral bonus processed successfully.'
                });
            }
            res.status(400).json({
                success: false,
                message: 'Not eligible for referral bonus.'
            });
        }
        catch (error) {
            console.error('Referral bonus error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error processing referral bonus.'
            });
        }
    }
    static async processSignupBonus(req, res) {
        const { referredWallet } = req.body;
        try {
            const referral = await Referral_1.default.findOne({ referredWallet });
            if (!referral) {
                return res.status(404).json({
                    success: false,
                    message: 'Referral not found.'
                });
            }
            if (referral.canClaimSignupBonus()) {
                referral.signupBonusGiven = true;
                await referral.save();
                return res.status(200).json({
                    success: true,
                    message: 'Signup bonus granted successfully.'
                });
            }
            res.status(400).json({
                success: false,
                message: 'Signup bonus already claimed.'
            });
        }
        catch (error) {
            console.error('Signup bonus error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error processing signup bonus.'
            });
        }
    }
}
exports.ReferralController = ReferralController;
//# sourceMappingURL=ReferralController.js.map