"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const wheel_1 = require("../controllers/wheel");
const auth_1 = require("../middleware/auth");
const rateLimit_1 = require("../middleware/rateLimit");
const router = express_1.default.Router();
router.get('/config', wheel_1.WheelController.getWheelConfig);
router.post('/spin', auth_1.authenticateToken, (0, rateLimit_1.rateLimitMiddleware)('wheel-spin', 30, 60), wheel_1.WheelController.spinWheel);
router.get('/history', auth_1.authenticateToken, (0, rateLimit_1.rateLimitMiddleware)('wheel-history', 100, 60), wheel_1.WheelController.getSpinHistory);
router.get('/stats', (0, rateLimit_1.rateLimitMiddleware)('wheel-stats', 60, 60), wheel_1.WheelController.getWheelStats);
exports.default = router;
//# sourceMappingURL=wheel.js.map