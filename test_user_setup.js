const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// User Schema
const UserSchema = new mongoose.Schema({
  walletAddress: { type: String, required: true, unique: true },
  level: { type: Number, default: 1 },
  totalTaps: { type: Number, default: 0 },
  dailyTapsLeft: { type: Number, default: 2000 },
  tokenBalance: { type: Number, default: 100 },
  chipBalance: { type: Number, default: 50 },
  isActive: { type: Boolean, default: true },
  isBanned: { type: Boolean, default: false }
}, { timestamps: true });

const User = mongoose.model('User', UserSchema);

async function createTestUser() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const testWallet = '0x1234567890123456789012345678901234567890';
    
    // Delete existing test user if exists
    await User.deleteOne({ walletAddress: testWallet });
    
    // Create test user
    const testUser = await User.create({
      walletAddress: testWallet,
      level: 5, // Set to level 5 to unlock wheel challenges
      totalTaps: 500,
      tokenBalance: 100,
      chipBalance: 50
    });

    console.log('Test user created:', testUser._id);

    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: testUser._id, 
        walletAddress: testUser.walletAddress 
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    console.log('\n=== TEST CREDENTIALS ===');
    console.log('User ID:', testUser._id);
    console.log('Wallet:', testUser.walletAddress);
    console.log('Level:', testUser.level);
    console.log('JWT Token:', token);
    console.log('\n=== CURL EXAMPLES ===');
    console.log('Get Daily Challenges:');
    console.log(`curl -H "Authorization: Bearer ${token}" http://localhost:3000/api/challenges/daily`);
    console.log('\nClaim Daily Reward:');
    console.log(`curl -X POST -H "Authorization: Bearer ${token}" http://localhost:3000/api/challenges/daily-claim`);
    
    await mongoose.disconnect();
    
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

createTestUser();
