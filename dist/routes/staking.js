"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const staking_1 = require("../controllers/staking");
const auth_1 = require("../middleware/auth");
const rateLimit_1 = require("../middleware/rateLimit");
const router = express_1.default.Router();
router.get('/pools', (0, rateLimit_1.rateLimitMiddleware)('staking-pools', 100, 60), staking_1.StakingController.getStakingPools);
router.post('/join', auth_1.authenticateToken, (0, rateLimit_1.rateLimitMiddleware)('staking-join', 10, 60), staking_1.StakingController.joinStakingPool);
router.get('/positions', auth_1.authenticateToken, (0, rateLimit_1.rateLimitMiddleware)('staking-positions', 60, 60), staking_1.StakingController.getUserStakingPositions);
router.post('/withdraw', auth_1.authenticateToken, (0, rateLimit_1.rateLimitMiddleware)('staking-withdraw', 20, 60), staking_1.StakingController.withdrawFromStaking);
router.get('/analytics', (0, rateLimit_1.rateLimitMiddleware)('staking-analytics', 30, 60), staking_1.StakingController.getStakingAnalytics);
exports.default = router;
//# sourceMappingURL=staking.js.map