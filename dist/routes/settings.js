"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const settings_1 = require("../controllers/settings");
const auth_1 = require("../middleware/auth");
const rateLimit_1 = require("../middleware/rateLimit");
const router = express_1.default.Router();
router.get('/config', (0, rateLimit_1.rateLimitMiddleware)('settings-config', 100, 60), settings_1.SettingsController.getWhitelabelConfig);
router.get('/admin/settings', auth_1.authenticateAdmin, (0, rateLimit_1.rateLimitMiddleware)('admin-settings', 60, 60), settings_1.SettingsController.getAllSettings);
router.get('/admin/settings/:category', auth_1.authenticateAdmin, (0, rateLimit_1.rateLimitMiddleware)('admin-settings-category', 60, 60), settings_1.SettingsController.getSettingsByCategory);
router.post('/admin/settings', auth_1.authenticateAdmin, (0, rateLimit_1.rateLimitMiddleware)('admin-create-setting', 20, 60), settings_1.SettingsController.createSetting);
router.put('/admin/settings/:key', auth_1.authenticateAdmin, (0, rateLimit_1.rateLimitMiddleware)('admin-update-setting', 30, 60), settings_1.SettingsController.updateSetting);
router.put('/admin/settings/bulk', auth_1.authenticateAdmin, (0, rateLimit_1.rateLimitMiddleware)('admin-bulk-update', 5, 60), settings_1.SettingsController.bulkUpdateSettings);
router.delete('/admin/settings/:key', auth_1.authenticateAdmin, (0, rateLimit_1.rateLimitMiddleware)('admin-delete-setting', 10, 60), settings_1.SettingsController.deleteSetting);
router.get('/admin/settings/export', auth_1.authenticateAdmin, (0, rateLimit_1.rateLimitMiddleware)('admin-export-settings', 2, 60), settings_1.SettingsController.exportSettings);
exports.default = router;
//# sourceMappingURL=settings.js.map