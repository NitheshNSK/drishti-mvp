"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticateSocket = exports.authenticateAdmin = exports.authenticateToken = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_1 = __importDefault(require("../models/User"));
const authenticateToken = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        const token = authHeader && authHeader.split(' ')[1];
        if (!token) {
            res.status(401).json({
                success: false,
                error: 'Access token required'
            });
            return;
        }
        const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
        const user = await User_1.default.findById(decoded.userId);
        if (!user) {
            res.status(401).json({
                success: false,
                error: 'User not found'
            });
            return;
        }
        if (!user.isActive || user.isBanned) {
            res.status(401).json({
                success: false,
                error: 'Account is disabled or banned'
            });
            return;
        }
        user.resetDailyLimits();
        await user.save();
        req.user = {
            userId: user._id.toString(),
            walletAddress: user.walletAddress,
            level: user.level
        };
        next();
    }
    catch (error) {
        if (error instanceof jsonwebtoken_1.default.JsonWebTokenError) {
            res.status(401).json({
                success: false,
                error: 'Invalid or expired token'
            });
            return;
        }
        console.error('Auth middleware error:', error);
        res.status(500).json({
            success: false,
            error: 'Authentication failed'
        });
    }
};
exports.authenticateToken = authenticateToken;
const authenticateAdmin = async (req, res, next) => {
    try {
        await (0, exports.authenticateToken)(req, res, () => { });
        if (!req.user) {
            res.status(401).json({
                success: false,
                error: 'Authentication required'
            });
            return;
        }
        const adminWallets = process.env.ADMIN_WALLET_ADDRESSES?.split(',') || [];
        const isAdmin = adminWallets.includes(req.user.walletAddress);
        if (!isAdmin) {
            res.status(403).json({
                success: false,
                error: 'Admin access required'
            });
            return;
        }
        next();
    }
    catch (error) {
        console.error('Admin auth middleware error:', error);
        res.status(500).json({
            success: false,
            error: 'Admin authentication failed'
        });
    }
};
exports.authenticateAdmin = authenticateAdmin;
const authenticateSocket = async (socket, next) => {
    try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];
        if (!token) {
            return next(new Error('Authentication token required'));
        }
        const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
        const user = await User_1.default.findById(decoded.userId);
        if (!user || !user.isActive || user.isBanned) {
            return next(new Error('Invalid user or account disabled'));
        }
        user.resetDailyLimits();
        await user.save();
        socket.user = {
            userId: user._id.toString(),
            walletAddress: user.walletAddress,
            level: user.level
        };
        next();
    }
    catch (error) {
        console.error('Socket auth error:', error);
        next(new Error('Authentication failed'));
    }
};
exports.authenticateSocket = authenticateSocket;
exports.default = exports.authenticateToken;
//# sourceMappingURL=auth.js.map