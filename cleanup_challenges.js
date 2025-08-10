const mongoose = require('mongoose');
require('dotenv').config();

// Challenge Schema
const ChallengeSchema = new mongoose.Schema({
  userId: String,
  challengeId: String,
  type: String,
  gameType: String,
  title: String,
  description: String,
  requirements: {
    target: Number,
    current: Number,
    condition: String
  },
  rewards: {
    tokens: Number,
    chips: Number,
    experience: Number,
    special: String
  },
  status: String,
  expiresAt: Date,
  completedAt: Date,
  claimedAt: Date,
  difficulty: String,
  isDaily: Boolean,
  streakDay: Number
}, { timestamps: true });

const Challenge = mongoose.model('Challenge', ChallengeSchema);

async function cleanupChallenges() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const testUserId = '6890f500e4e35c897791bdbb';
    
    // Delete all challenges for test user
    const result = await Challenge.deleteMany({ userId: testUserId });
    console.log(`Deleted ${result.deletedCount} challenges for test user`);
    
    await mongoose.disconnect();
    console.log('Cleanup completed');
    
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

cleanupChallenges();
