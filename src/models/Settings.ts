import { Schema, model, Model } from 'mongoose';
import { ISettings, ISettingsModel } from '../types';

const SettingsSchema = new Schema<ISettings>({
  key: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  value: {
    type: Schema.Types.Mixed,
    required: true
  },
  category: {
    type: String,
    required: true,
    enum: ['admin', 'game', 'blockchain', 'ui', 'security', 'general'],
    index: true
  },
  description: {
    type: String,
    required: false
  },
  isEncrypted: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastModifiedBy: {
    type: String,
    required: false
  }
}, {
  timestamps: true
});

// Indexes for performance
SettingsSchema.index({ key: 1 });
SettingsSchema.index({ category: 1 });
SettingsSchema.index({ isActive: 1 });

// Static method to get setting by key
SettingsSchema.statics.getSetting = async function(key: string) {
  const setting = await this.findOne({ key, isActive: true });
  return setting ? setting.value : null;
};

// Static method to update setting
SettingsSchema.statics.updateSetting = async function(key: string, value: any, modifiedBy?: string) {
  return await this.findOneAndUpdate(
    { key },
    { 
      value, 
      lastModifiedBy: modifiedBy,
      updatedAt: new Date()
    },
    { new: true, upsert: true }
  );
};

// Static method to get settings by category
SettingsSchema.statics.getSettingsByCategory = async function(category: string) {
  const settings = await this.find({ category, isActive: true });
  const result: { [key: string]: any } = {};
  settings.forEach((setting: any) => {
    result[setting.key] = setting.value;
  });
  return result;
};

export default model<ISettings, Model<ISettings> & ISettingsModel>('Settings', SettingsSchema);
