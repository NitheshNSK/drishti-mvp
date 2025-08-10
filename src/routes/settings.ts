import express from 'express';
import { SettingsController } from '../controllers/settings';
import { authenticateToken, authenticateAdmin } from '../middleware/auth';
import { rateLimitMiddleware } from '../middleware/rateLimit';

const router = express.Router();

/**
 * @route GET /api/settings/config
 * @desc Get public whitelabel configuration for frontend
 * @access Public
 */
router.get('/config', 
  rateLimitMiddleware('settings-config', 100, 60), // 100 requests per minute
  SettingsController.getWhitelabelConfig
);

/**
 * @route GET /api/admin/settings
 * @desc Get all settings (admin only)
 * @access Private (Admin)
 */
router.get('/admin/settings',
  authenticateAdmin,
  rateLimitMiddleware('admin-settings', 60, 60), // 60 requests per minute
  SettingsController.getAllSettings
);

/**
 * @route GET /api/admin/settings/:category
 * @desc Get settings by category (admin only)
 * @access Private (Admin)
 */
router.get('/admin/settings/:category',
  authenticateAdmin,
  rateLimitMiddleware('admin-settings-category', 60, 60),
  SettingsController.getSettingsByCategory
);

/**
 * @route POST /api/admin/settings
 * @desc Create a new setting (admin only)
 * @access Private (Admin)
 * @body {
 *   key: string,
 *   value: any,
 *   category: string,
 *   description?: string,
 *   isEncrypted?: boolean
 * }
 */
router.post('/admin/settings',
  authenticateAdmin,
  rateLimitMiddleware('admin-create-setting', 20, 60), // 20 requests per minute
  SettingsController.createSetting
);

/**
 * @route PUT /api/admin/settings/:key
 * @desc Update a specific setting (admin only)
 * @access Private (Admin)
 * @body {
 *   value: any,
 *   category?: string,
 *   description?: string
 * }
 */
router.put('/admin/settings/:key',
  authenticateAdmin,
  rateLimitMiddleware('admin-update-setting', 30, 60), // 30 requests per minute
  SettingsController.updateSetting
);

/**
 * @route PUT /api/admin/settings/bulk
 * @desc Bulk update settings for whitelabel customization (admin only)
 * @access Private (Admin)
 * @body {
 *   settings: Array<{
 *     key: string,
 *     value: any,
 *     category?: string,
 *     description?: string
 *   }>
 * }
 */
router.put('/admin/settings/bulk',
  authenticateAdmin,
  rateLimitMiddleware('admin-bulk-update', 5, 60), // 5 requests per minute (bulk operations)
  SettingsController.bulkUpdateSettings
);

/**
 * @route DELETE /api/admin/settings/:key
 * @desc Delete a setting (admin only)
 * @access Private (Admin)
 */
router.delete('/admin/settings/:key',
  authenticateAdmin,
  rateLimitMiddleware('admin-delete-setting', 10, 60), // 10 requests per minute
  SettingsController.deleteSetting
);

/**
 * @route GET /api/admin/settings/export
 * @desc Export all settings for backup or migration (admin only)
 * @access Private (Admin)
 */
router.get('/admin/settings/export',
  authenticateAdmin,
  rateLimitMiddleware('admin-export-settings', 2, 60), // 2 requests per minute
  SettingsController.exportSettings
);

export default router;
