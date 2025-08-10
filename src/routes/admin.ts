import express from 'express';
import { AdminController } from '../controllers/AdminController';
import { authenticateAdmin } from '../middleware/auth';

const router = express.Router();

/**
 * @route GET /api/admin/dashboard
 * @desc Get comprehensive dashboard analytics
 * @access Private (Admin)
 */
router.get('/dashboard', authenticateAdmin, AdminController.getDashboardAnalytics);

/**
 * @route GET /api/admin/users/analytics
 * @desc Get detailed user analytics
 * @access Private (Admin)
 */
router.get('/users/analytics', authenticateAdmin, AdminController.getUserAnalytics);

/**
 * @route PUT /api/admin/users/:userId/ban
 * @desc Ban or unban a user
 * @access Private (Admin)
 */
router.put('/users/:userId/ban', authenticateAdmin, AdminController.toggleUserBan);

/**
 * @route GET /api/admin/system/health
 * @desc Get system health and performance metrics
 * @access Private (Admin)
 */
router.get('/system/health', authenticateAdmin, AdminController.getSystemHealth);

/**
 * @route GET /api/admin/export/users
 * @desc Export user data for backup/analysis
 * @access Private (Admin)
 */
router.get('/export/users', authenticateAdmin, AdminController.exportUserData);

/**
 * @route GET /api/admin/transactions/analytics
 * @desc Get detailed transaction analytics
 * @access Private (Admin)
 */
router.get('/transactions/analytics', authenticateAdmin, AdminController.getTransactionAnalytics);

export default router;
