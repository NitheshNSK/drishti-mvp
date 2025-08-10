import express from 'express';
import { StakingController } from '../controllers/staking';
import { authenticateToken } from '../middleware/auth';
import { rateLimitMiddleware } from '../middleware/rateLimit';

const router = express.Router();

/**
 * @route GET /api/staking/pools
 * @desc Get all available staking pools
 * @access Public
 */
router.get('/pools',
  rateLimitMiddleware('staking-pools', 100, 60), // 100 requests per minute
  StakingController.getStakingPools
);

/**
 * @route POST /api/staking/join
 * @desc Join a staking pool
 * @access Private (requires authentication)
 * @body {
 *   poolType: 'starter' | 'growth' | 'power' | 'vip',
 *   amount: number
 * }
 */
router.post('/join',
  authenticateToken,
  rateLimitMiddleware('staking-join', 10, 60), // 10 requests per minute
  StakingController.joinStakingPool
);

/**
 * @route GET /api/staking/positions
 * @desc Get user's staking positions
 * @access Private (requires authentication)
 * @query {
 *   status?: 'active' | 'completed' | 'early_withdrawal' | 'all'
 * }
 */
router.get('/positions',
  authenticateToken,
  rateLimitMiddleware('staking-positions', 60, 60), // 60 requests per minute
  StakingController.getUserStakingPositions
);

/**
 * @route POST /api/staking/withdraw
 * @desc Withdraw from staking pool
 * @access Private (requires authentication)
 * @body {
 *   stakingPoolId: string,
 *   isEarlyWithdrawal?: boolean
 * }
 */
router.post('/withdraw',
  authenticateToken,
  rateLimitMiddleware('staking-withdraw', 20, 60), // 20 requests per minute
  StakingController.withdrawFromStaking
);

/**
 * @route GET /api/staking/analytics
 * @desc Get staking analytics and statistics
 * @access Public
 * @query {
 *   period?: 'daily' | 'weekly' | 'all'
 * }
 */
router.get('/analytics',
  rateLimitMiddleware('staking-analytics', 30, 60), // 30 requests per minute
  StakingController.getStakingAnalytics
);

export default router;
