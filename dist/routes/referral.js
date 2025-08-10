"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const ReferralController_1 = require("../controllers/ReferralController");
const auth_1 = require("../middleware/auth");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const router = (0, express_1.Router)();
const referralRateLimit = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: {
        success: false,
        message: 'Too many referral requests, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});
router.post('/bonus', referralRateLimit, auth_1.authenticateToken, ReferralController_1.ReferralController.processReferralBonus);
router.post('/signup-bonus', referralRateLimit, auth_1.authenticateToken, ReferralController_1.ReferralController.processSignupBonus);
exports.default = router;
//# sourceMappingURL=referral.js.map