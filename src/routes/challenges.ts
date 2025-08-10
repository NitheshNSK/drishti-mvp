import { Router } from 'express';
import { ChallengeController } from '../controllers/ChallengeController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

/**
 * @route GET /api/challenges/daily
 * @desc Get user's daily challenges
 * @access Private
 */
router.get('/daily', authenticateToken, ChallengeController.getDailyChallenges);

/**
 * @route POST /api/challenges/daily-claim
 * @desc Claim daily login reward
 * @access Private
 */
router.post('/daily-claim', authenticateToken, ChallengeController.claimDailyReward);

/**
 * @route POST /api/challenges/:challengeId/claim
 * @desc Claim challenge reward
 * @access Private
 */
router.post('/:challengeId/claim', authenticateToken, ChallengeController.claimChallengeReward);

export default router;
