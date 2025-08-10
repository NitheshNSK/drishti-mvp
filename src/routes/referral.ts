import { Router } from 'express';
import { ReferralController } from '../controllers/ReferralController';
import { authenticateToken } from '../middleware/auth';
import rateLimit from 'express-rate-limit';

const router = Router();

// Rate limiting for referral operations
const referralRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 requests per windowMs
  message: {
    success: false,
    message: 'Too many referral requests, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * @route POST /api/referral/bonus
 * @desc Process referral bonus eligibility
 * @access Private
 */
router.post('/bonus', referralRateLimit, authenticateToken, ReferralController.processReferralBonus);

/**
 * @route POST /api/referral/signup-bonus
 * @desc Process signup bonus eligibility
 * @access Private
 */
router.post('/signup-bonus', referralRateLimit, authenticateToken, ReferralController.processSignupBonus);

export default router;
