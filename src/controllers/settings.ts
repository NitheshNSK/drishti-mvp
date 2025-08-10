import { Request, Response } from 'express';
import Settings from '../models/Settings';
import { IApiResponse } from '../types';
import crypto from 'crypto';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    walletAddress: string;
    level: number;
  };
}

export class SettingsController {
  
  /**
   * Get all settings by category
   * @route GET /api/admin/settings/:category
   */
  static async getSettingsByCategory(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const { category } = req.params;
      
      if (!['admin', 'game', 'blockchain', 'ui', 'security', 'general'].includes(category)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category. Must be one of: admin, game, blockchain, ui, security, general'
        });
      }

      const settings = await Settings.find({ 
        category, 
        isActive: true 
      }).select('-__v');

      // Filter out encrypted sensitive data for security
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

    } catch (error) {
      console.error('Get settings by category error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching settings'
      });
    }
  }

  /**
   * Get all settings for whitelabel configuration
   * @route GET /api/admin/settings
   */
  static async getAllSettings(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const settings = await Settings.find({ isActive: true }).select('-__v');
      
      // Group settings by category
      const groupedSettings: { [key: string]: any[] } = {};
      
      settings.forEach(setting => {
        if (!groupedSettings[setting.category]) {
          groupedSettings[setting.category] = [];
        }
        
        // Filter out sensitive data
        if (setting.isEncrypted && setting.key.includes('private_key')) {
          groupedSettings[setting.category].push({
            ...setting.toObject(),
            value: '***ENCRYPTED***'
          });
        } else {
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

    } catch (error) {
      console.error('Get all settings error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching all settings'
      });
    }
  }

  /**
   * Update a specific setting
   * @route PUT /api/admin/settings/:key
   */
  static async updateSetting(req: AuthenticatedRequest, res: Response<IApiResponse>) {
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

      // Find existing setting
      const existingSetting = await Settings.findOne({ key, isActive: true });
      
      if (!existingSetting) {
        return res.status(404).json({
          success: false,
          message: 'Setting not found'
        });
      }

      // Update setting
      const updatedSetting = await Settings.findOneAndUpdate(
        { key },
        {
          value,
          category: category || existingSetting.category,
          description: description || existingSetting.description,
          lastModifiedBy: modifiedBy,
          updatedAt: new Date()
        },
        { new: true }
      );

      res.status(200).json({
        success: true,
        data: {
          setting: {
            ...updatedSetting!.toObject(),
            value: updatedSetting!.isEncrypted && key.includes('private_key') ? '***ENCRYPTED***' : updatedSetting!.value
          }
        },
        message: `Setting '${key}' updated successfully`
      });

    } catch (error) {
      console.error('Update setting error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error updating setting'
      });
    }
  }

  /**
   * Create a new setting
   * @route POST /api/admin/settings
   */
  static async createSetting(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const { key, value, category, description, isEncrypted = false } = req.body;
      const modifiedBy = req.user?.walletAddress || 'unknown';

      if (!key || !value || !category) {
        return res.status(400).json({
          success: false,
          message: 'Key, value, and category are required'
        });
      }

      // Check if setting already exists
      const existingSetting = await Settings.findOne({ key });
      if (existingSetting) {
        return res.status(409).json({
          success: false,
          message: 'Setting with this key already exists'
        });
      }

      // Create new setting
      const newSetting = await Settings.create({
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

    } catch (error) {
      console.error('Create setting error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error creating setting'
      });
    }
  }

  /**
   * Delete a setting
   * @route DELETE /api/admin/settings/:key
   */
  static async deleteSetting(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const { key } = req.params;
      const modifiedBy = req.user?.walletAddress || 'unknown';

      // Soft delete by setting isActive to false
      const deletedSetting = await Settings.findOneAndUpdate(
        { key },
        { 
          isActive: false,
          lastModifiedBy: modifiedBy,
          updatedAt: new Date()
        },
        { new: true }
      );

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

    } catch (error) {
      console.error('Delete setting error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error deleting setting'
      });
    }
  }

  /**
   * Get whitelabel configuration for frontend
   * @route GET /api/settings/config
   */
  static async getWhitelabelConfig(req: Request, res: Response<IApiResponse>) {
    try {
      // Get public settings that can be exposed to frontend
      const publicSettings = await Settings.find({
        category: { $in: ['ui', 'general', 'game'] },
        key: { $nin: ['admin_private_key', 'rpc_url'] }, // Exclude sensitive data
        isActive: true
      }).select('key value category description -_id');

      // Format for frontend consumption
      const config: { [key: string]: any } = {};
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

    } catch (error) {
      console.error('Get whitelabel config error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching configuration'
      });
    }
  }

  /**
   * Bulk update settings for easy whitelabel customization
   * @route PUT /api/admin/settings/bulk
   */
  static async bulkUpdateSettings(req: AuthenticatedRequest, res: Response<IApiResponse>) {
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

          const updatedSetting = await Settings.findOneAndUpdate(
            { key },
            {
              value,
              category,
              description,
              lastModifiedBy: modifiedBy,
              updatedAt: new Date()
            },
            { new: true, upsert: true }
          );

          results.push({
            key,
            success: true,
            setting: {
              ...updatedSetting.toObject(),
              value: updatedSetting.isEncrypted && key.includes('private_key') ? '***ENCRYPTED***' : updatedSetting.value
            }
          });

        } catch (error) {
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

    } catch (error) {
      console.error('Bulk update settings error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error during bulk update'
      });
    }
  }

  /**
   * Export settings for backup or migration
   * @route GET /api/admin/settings/export
   */
  static async exportSettings(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const settings = await Settings.find({ isActive: true }).select('-_id -__v -createdAt -updatedAt');
      
      // Filter out sensitive data for export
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

    } catch (error) {
      console.error('Export settings error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error exporting settings'
      });
    }
  }
}

export default SettingsController;
