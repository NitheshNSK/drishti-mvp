"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const Settings_1 = __importDefault(require("../models/Settings"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
async function initializeSettings() {
    try {
        await mongoose_1.default.connect(process.env.MONGODB_URI);
        console.log('MongoDB connected for settings initialization');
        const adminSettings = [
            {
                key: 'admin_wallet_address',
                value: '0x896321dfb1355FC0fd654cB4616566212b680470',
                category: 'admin',
                description: 'Admin wallet address for whitelabel platform',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'admin_private_key',
                value: '979af802c6852586b23d8291f3689e7af835ec51e98a489862f42aed80d563f7',
                category: 'admin',
                description: 'Admin private key (encrypted)',
                isEncrypted: true,
                lastModifiedBy: 'system'
            },
            {
                key: 'platform_name',
                value: 'DRISHTI Games',
                category: 'general',
                description: 'Platform name for whitelabel customization',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'token_symbol',
                value: 'DRISHTI',
                category: 'blockchain',
                description: 'Platform token symbol',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'contract_address',
                value: '0x1234567890123456789012345678901234567890',
                category: 'blockchain',
                description: 'Smart contract address',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'chain_id',
                value: 1,
                category: 'blockchain',
                description: 'Blockchain network chain ID',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'rpc_url',
                value: 'https://eth-mainnet.alchemyapi.io/v2/your-api-key',
                category: 'blockchain',
                description: 'RPC endpoint URL',
                isEncrypted: false,
                lastModifiedBy: 'system'
            }
        ];
        const gameSettings = [
            {
                key: 'daily_tap_limit',
                value: 2000,
                category: 'game',
                description: 'Daily tap limit per user',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'base_tap_reward',
                value: 0.001,
                category: 'game',
                description: 'Base reward per tap',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'daily_spin_limit',
                value: 10,
                category: 'game',
                description: 'Daily wheel spin limit per user',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'min_bet_amount',
                value: 10,
                category: 'game',
                description: 'Minimum bet amount for wheel',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'max_bet_amount',
                value: 1000,
                category: 'game',
                description: 'Maximum bet amount for wheel',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'wheel_green_multiplier',
                value: 14,
                category: 'game',
                description: 'Green segment multiplier',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'wheel_red_multiplier',
                value: 3,
                category: 'game',
                description: 'Red segment multiplier',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'wheel_blue_multiplier',
                value: 2,
                category: 'game',
                description: 'Blue segment multiplier',
                isEncrypted: false,
                lastModifiedBy: 'system'
            }
        ];
        const uiSettings = [
            {
                key: 'primary_color',
                value: '#4F46E5',
                category: 'ui',
                description: 'Primary brand color',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'secondary_color',
                value: '#10B981',
                category: 'ui',
                description: 'Secondary brand color',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'logo_url',
                value: '/assets/logo.png',
                category: 'ui',
                description: 'Platform logo URL',
                isEncrypted: false,
                lastModifiedBy: 'system'
            },
            {
                key: 'favicon_url',
                value: '/assets/favicon.ico',
                category: 'ui',
                description: 'Platform favicon URL',
                isEncrypted: false,
                lastModifiedBy: 'system'
            }
        ];
        const allSettings = [...adminSettings, ...gameSettings, ...uiSettings];
        for (const setting of allSettings) {
            await Settings_1.default.findOneAndUpdate({ key: setting.key }, setting, { upsert: true, new: true });
            console.log(`✓ ${setting.key} updated`);
        }
        console.log('\n🎉 Settings initialization completed successfully!');
        console.log(`📊 Initialized ${allSettings.length} settings`);
        await mongoose_1.default.connection.close();
        console.log('MongoDB connection closed');
    }
    catch (error) {
        console.error('❌ Error initializing settings:', error);
        process.exit(1);
    }
}
initializeSettings();
//# sourceMappingURL=initSettings.js.map