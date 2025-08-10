"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_1 = __importDefault(require("../models/User"));
const crypto_1 = require("../utils/crypto");
const router = express_1.default.Router();
router.post('/metamask-login', async (req, res) => {
    try {
        const { signature, walletAddress, nonce } = req.body;
        if (!signature || !walletAddress || !nonce) {
            return res.status(400).json({
                success: false,
                message: 'Signature, wallet address, and nonce are required'
            });
        }
        const isValidSignature = (0, crypto_1.verifySignature)(walletAddress, signature, nonce);
        if (!isValidSignature) {
            return res.status(401).json({
                success: false,
                message: 'Invalid signature'
            });
        }
        const user = await User_1.default.findOneAndUpdate({ walletAddress }, { $setOnInsert: { walletAddress } }, { new: true, upsert: true });
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error('JWT_SECRET is not configured');
        }
        const token = jsonwebtoken_1.default.sign({ userId: user._id, walletAddress: user.walletAddress }, jwtSecret, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
        res.status(200).json({
            success: true,
            data: { token, userId: user._id, walletAddress: user.walletAddress, level: user.level },
            message: 'Login successful'
        });
    }
    catch (error) {
        console.error('MetaMask login error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during login'
        });
    }
});
exports.default = router;
//# sourceMappingURL=auth.js.map