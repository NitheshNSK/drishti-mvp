"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const ChallengeController_1 = require("../controllers/ChallengeController");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.get('/daily', auth_1.authenticateToken, ChallengeController_1.ChallengeController.getDailyChallenges);
router.post('/daily-claim', auth_1.authenticateToken, ChallengeController_1.ChallengeController.claimDailyReward);
router.post('/:challengeId/claim', auth_1.authenticateToken, ChallengeController_1.ChallengeController.claimChallengeReward);
exports.default = router;
//# sourceMappingURL=challenges.js.map