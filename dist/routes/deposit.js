"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const DepositController_1 = require("../controllers/DepositController");
const auth_1 = require("../middleware/auth");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const router = (0, express_1.Router)();
const depositRateLimit = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: {
        success: false,
        message: 'Too many deposit requests, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});
router.post('/chips', depositRateLimit, auth_1.authenticateToken, DepositController_1.DepositController.purchaseChips);
router.post('/withdraw', depositRateLimit, auth_1.authenticateToken, DepositController_1.DepositController.requestWithdrawal);
router.post('/confirm', depositRateLimit, auth_1.authenticateToken, DepositController_1.DepositController.confirmDeposit);
router.get('/balances', auth_1.authenticateToken, DepositController_1.DepositController.getUserBalances);
exports.default = router;
//# sourceMappingURL=deposit.js.map