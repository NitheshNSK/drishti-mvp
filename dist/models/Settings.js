"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = require("mongoose");
const SettingsSchema = new mongoose_1.Schema({
    key: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    value: {
        type: mongoose_1.Schema.Types.Mixed,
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
SettingsSchema.index({ key: 1 });
SettingsSchema.index({ category: 1 });
SettingsSchema.index({ isActive: 1 });
SettingsSchema.statics.getSetting = async function (key) {
    const setting = await this.findOne({ key, isActive: true });
    return setting ? setting.value : null;
};
SettingsSchema.statics.updateSetting = async function (key, value, modifiedBy) {
    return await this.findOneAndUpdate({ key }, {
        value,
        lastModifiedBy: modifiedBy,
        updatedAt: new Date()
    }, { new: true, upsert: true });
};
SettingsSchema.statics.getSettingsByCategory = async function (category) {
    const settings = await this.find({ category, isActive: true });
    const result = {};
    settings.forEach((setting) => {
        result[setting.key] = setting.value;
    });
    return result;
};
exports.default = (0, mongoose_1.model)('Settings', SettingsSchema);
//# sourceMappingURL=Settings.js.map