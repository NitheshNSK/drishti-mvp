"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.rateLimitMiddleware = rateLimitMiddleware;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
function rateLimitMiddleware(name, max, windowMs) {
    return (0, express_rate_limit_1.default)({
        windowMs,
        max,
        message: {
            error: `${name}: Too many requests, please try again later.`
        },
        keyGenerator: (req) => {
            return req.ip || 'unknown';
        },
        standardHeaders: true,
        legacyHeaders: false
    });
}
exports.default = rateLimitMiddleware;
//# sourceMappingURL=rateLimit.js.map