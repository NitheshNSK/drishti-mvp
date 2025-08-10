import express from 'express';
import { WheelController } from '../controllers/wheel';
import { authenticateToken } from '../middleware/auth';
import { rateLimitMiddleware } from '../middleware/rateLimit';

const router = express.Router();

/**
 * @route GET /api/game/wheel/config
 * @desc Get wheel configuration (segments, multipliers, betting limits)
 * @access Public
 */
router.get('/config', WheelController.getWheelConfig);

/**
 * @route POST /api/game/wheel/spin
 * @desc Process a wheel spin with provably fair mechanics
 * @access Private (requires authentication)
 * @body {
 *   betAmount: number,
 *   selectedSegments: string[],
 *   userSeed?: string
 * }
 */
router.post('/spin', 
  authenticateToken,
  rateLimitMiddleware('wheel-spin', 30, 60), // 30 spins per minute max
  WheelController.spinWheel
);

/**
 * @route GET /api/game/wheel/history
 * @desc Get user's wheel spin history
 * @access Private (requires authentication)
 * @query {
 *   page?: number,
 *   limit?: number
 * }
 */
router.get('/history',
  authenticateToken,
  rateLimitMiddleware('wheel-history', 100, 60), // 100 requests per minute
  WheelController.getSpinHistory
);

/**
 * @route GET /api/game/wheel/stats
 * @desc Get wheel statistics (overall game stats, segment hit rates)
 * @access Public
 * @query {
 *   period?: 'daily' | 'weekly' | 'all'
 * }
 */
router.get('/stats',
  rateLimitMiddleware('wheel-stats', 60, 60), // 60 requests per minute
  WheelController.getWheelStats
);

export default router;
