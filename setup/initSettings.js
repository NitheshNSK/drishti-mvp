const mongoose = require('mongoose');
const Settings = require('./models/Settings').default;
require('dotenv').config();

// Connect to MongoDB
(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('MongoDB connected.');

    // Update admin wallet and private key
    await Settings.updateSetting('admin_wallet', '0x896321dfb1355FC0fd654cB4616566212b680470', 'system');
    await Settings.updateSetting('private_key', '979af802c6852586b23d8291f3689e7af835ec51e98a489862f42aed80d563f7', 'system');

    console.log('Admin wallet and private key updated.');
    process.exit(0);
  } catch (error) {
    console.error('Error connecting to MongoDB:', error);
    process.exit(1);
  }
})();
