"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SettingsController = void 0;
const Settings_1 = __importDefault(require("../models/Settings"));
class SettingsController {
    static async getSettingsByCategory(req, res) {
        try {
            const { category } = req.params;
            if (!['admin', 'game', 'blockchain', 'ui', 'security', 'general'].includes(category)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid category. Must be one of: admin, game, blockchain, ui, security, general'
                });
            }
            const settings = await Settings_1.default.find({
                category,
                isActive: true
            }).select('-__v');
            const filteredSettings = settings.map(setting => {
                if (setting.isEncrypted && setting.key.includes('private_key')) {
                    return {
                        ...setting.toObject(),
                        value: '***ENCRYPTED***'
                    };
                }
                return setting.toObject();
            });
            res.status(200).json({
                success: true,
                data: {
                    category,
                    settings: filteredSettings,
                    count: filteredSettings.length
                },
                message: `Settings retrieved for category: ${category}`
            });
        }
        catch (error) {
            console.error('Get settings by category error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching settings'
            });
        }
    }
    static async getAllSettings(req, res) {
        try {
            const settings = await Settings_1.default.find({ isActive: true }).select('-__v');
            const groupedSettings = {};
            settings.forEach(setting => {
                if (!groupedSettings[setting.category]) {
                    groupedSettings[setting.category] = [];
                }
                if (setting.isEncrypted && setting.key.includes('private_key')) {
                    groupedSettings[setting.category].push({
                        ...setting.toObject(),
                        value: '***ENCRYPTED***'
                    });
                }
                else {
                    groupedSettings[setting.category].push(setting.toObject());
                }
            });
            res.status(200).json({
                success: true,
                data: {
                    settings: groupedSettings,
                    totalCount: settings.length
                },
                message: 'All settings retrieved successfully'
            });
        }
        catch (error) {
            console.error('Get all settings error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching all settings'
            });
        }
    }
    static async updateSetting(req, res) {
        try {
            const { key } = req.params;
            const { value, category, description } = req.body;
            const modifiedBy = req.user?.walletAddress || 'unknown';
            if (!value) {
                return res.status(400).json({
                    success: false,
                    message: 'Value is required'
                });
            }
            const existingSetting = await Settings_1.default.findOne({ key, isActive: true });
            if (!existingSetting) {
                return res.status(404).json({
                    success: false,
                    message: 'Setting not found'
                });
            }
            const updatedSetting = await Settings_1.default.findOneAndUpdate({ key }, {
                value,
                category: category || existingSetting.category,
                description: description || existingSetting.description,
                lastModifiedBy: modifiedBy,
                updatedAt: new Date()
            }, { new: true });
            res.status(200).json({
                success: true,
                data: {
                    setting: {
                        ...updatedSetting.toObject(),
                        value: updatedSetting.isEncrypted && key.includes('private_key') ? '***ENCRYPTED***' : updatedSetting.value
                    }
                },
                message: `Setting '${key}' updated successfully`
            });
        }
        catch (error) {
            console.error('Update setting error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error updating setting'
            });
        }
    }
    static async createSetting(req, res) {
        try {
            const { key, value, category, description, isEncrypted = false } = req.body;
            const modifiedBy = req.user?.walletAddress || 'unknown';
            if (!key || !value || !category) {
                return res.status(400).json({
                    success: false,
                    message: 'Key, value, and category are required'
                });
            }
            const existingSetting = await Settings_1.default.findOne({ key });
            if (existingSetting) {
                return res.status(409).json({
                    success: false,
                    message: 'Setting with this key already exists'
                });
            }
            const newSetting = await Settings_1.default.create({
                key,
                value,
                category,
                description,
                isEncrypted,
                lastModifiedBy: modifiedBy
            });
            res.status(201).json({
                success: true,
                data: {
                    setting: {
                        ...newSetting.toObject(),
                        value: isEncrypted && key.includes('private_key') ? '***ENCRYPTED***' : value
                    }
                },
                message: `Setting '${key}' created successfully`
            });
        }
        catch (error) {
            console.error('Create setting error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error creating setting'
            });
        }
    }
    static async deleteSetting(req, res) {
        try {
            const { key } = req.params;
            const modifiedBy = req.user?.walletAddress || 'unknown';
            const deletedSetting = await Settings_1.default.findOneAndUpdate({ key }, {
                isActive: false,
                lastModifiedBy: modifiedBy,
                updatedAt: new Date()
            }, { new: true });
            if (!deletedSetting) {
                return res.status(404).json({
                    success: false,
                    message: 'Setting not found'
                });
            }
            res.status(200).json({
                success: true,
                message: `Setting '${key}' deleted successfully`
            });
        }
        catch (error) {
            console.error('Delete setting error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error deleting setting'
            });
        }
    }
    static async getWhitelabelConfig(req, res) {
        try {
            const publicSettings = await Settings_1.default.find({
                category: { $in: ['ui', 'general', 'game'] },
                key: { $nin: ['admin_private_key', 'rpc_url'] },
                isActive: true
            }).select('key value category description -_id');
            const config = {};
            publicSettings.forEach(setting => {
                config[setting.key] = setting.value;
            });
            res.status(200).json({
                success: true,
                data: {
                    config,
                    timestamp: new Date().toISOString()
                },
                message: 'Whitelabel configuration retrieved'
            });
        }
        catch (error) {
            console.error('Get whitelabel config error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching configuration'
            });
        }
    }
    static async bulkUpdateSettings(req, res) {
        try {
            const { settings } = req.body;
            const modifiedBy = req.user?.walletAddress || 'unknown';
            if (!settings || !Array.isArray(settings)) {
                return res.status(400).json({
                    success: false,
                    message: 'Settings array is required'
                });
            }
            const results = [];
            const errors = [];
            for (const setting of settings) {
                try {
                    const { key, value, category, description } = setting;
                    if (!key || value === undefined) {
                        errors.push({ key, error: 'Key and value are required' });
                        continue;
                    }
                    const updatedSetting = await Settings_1.default.findOneAndUpdate({ key }, {
                        value,
                        category,
                        description,
                        lastModifiedBy: modifiedBy,
                        updatedAt: new Date()
                    }, { new: true, upsert: true });
                    results.push({
                        key,
                        success: true,
                        setting: {
                            ...updatedSetting.toObject(),
                            value: updatedSetting.isEncrypted && key.includes('private_key') ? '***ENCRYPTED***' : updatedSetting.value
                        }
                    });
                }
                catch (error) {
                    errors.push({
                        key: setting.key,
                        error: error instanceof Error ? error.message : 'Unknown error'
                    });
                }
            }
            res.status(200).json({
                success: true,
                data: {
                    updated: results,
                    errors,
                    totalProcessed: settings.length,
                    successCount: results.length,
                    errorCount: errors.length
                },
                message: `Bulk update completed. ${results.length} settings updated, ${errors.length} errors`
            });
        }
        catch (error) {
            console.error('Bulk update settings error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error during bulk update'
            });
        }
    }
    static async exportSettings(req, res) {
        try {
            const settings = await Settings_1.default.find({ isActive: true }).select('-_id -__v -createdAt -updatedAt');
            const exportData = settings.map(setting => {
                if (setting.isEncrypted && setting.key.includes('private_key')) {
                    return {
                        ...setting.toObject(),
                        value: '***ENCRYPTED_DATA_EXCLUDED***'
                    };
                }
                return setting.toObject();
            });
            res.status(200).json({
                success: true,
                data: {
                    settings: exportData,
                    exportedAt: new Date().toISOString(),
                    totalCount: exportData.length,
                    version: '1.0'
                },
                message: 'Settings exported successfully'
            });
        }
        catch (error) {
            console.error('Export settings error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error exporting settings'
            });
        }
    }
}
exports.SettingsController = SettingsController;
exports.default = SettingsController;
//# sourceMappingURL=settings.js.map