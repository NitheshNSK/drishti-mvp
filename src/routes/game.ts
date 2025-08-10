import express from 'express';
import authenticateToken from '../middleware/auth';
import TapController from '../controllers/tap';

const router = express.Router();

// Apply authentication middleware to all game routes
router.use(authenticateToken);

// Tap-to-Earn Game Routes
router.post('/tap', TapController.processTaps);
router.get('/status', TapController.getGameStatus);
router.get('/leaderboard', TapController.getLeaderboard);
router.get('/tap-history', TapController.getTapHistory);

// Lucky Wheel routes (coming in Milestone 3)
router.get('/wheel/config', (req, res) => {
  res.json({
    success: true,
    message: 'Lucky Wheel coming in Milestone 3!'
  });
});

export default router;
