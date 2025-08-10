import { Router } from 'express';
import { DepositController } from '../controllers/DepositController';
import { authenticateToken } from '../middleware/auth';
import rateLimit from 'express-rate-limit';

const router = Router();

// Rate limiting for deposit operations
const depositRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // limit each IP to 20 requests per windowMs
  message: {
    success: false,
    message: 'Too many deposit requests, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * @route POST /api/deposit/chips
 * @desc Purchase chips with tokens (1:1 ratio)
 * @access Private
 */
router.post('/chips', depositRateLimit, authenticateToken, DepositController.purchaseChips);

/**
 * @route POST /api/deposit/withdraw
 * @desc Request withdrawal to admin wallet
 * @access Private
 */
router.post('/withdraw', depositRateLimit, authenticateToken, DepositController.requestWithdrawal);

/**
 * @route POST /api/deposit/confirm
 * @desc Confirm deposit (for testing/simulation)
 * @access Private
 */
router.post('/confirm', depositRateLimit, authenticateToken, DepositController.confirmDeposit);

/**
 * @route GET /api/deposit/balances
 * @desc Get user balances
 * @access Private
 */
router.get('/balances', authenticateToken, DepositController.getUserBalances);

export default router;
