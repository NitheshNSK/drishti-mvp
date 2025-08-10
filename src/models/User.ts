import { Schema, model } from 'mongoose';
import { IUser } from '../types';

const UserSchema = new Schema<IUser>({
  walletAddress: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    index: true
  },
  level: {
    type: Number,
    default: 1,
    min: 1,
    max: 50
  },
  totalTaps: {
    type: Number,
    default: 0,
    min: 0
  },
  dailyTapsLeft: {
    type: Number,
    default: parseInt(process.env.DAILY_TAP_LIMIT || '2000'),
    min: 0
  },
  tokenBalance: {
    type: Number,
    default: 0,
    min: 0
  },
  stakedAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  dailySpinsLeft: {
    type: Number,
    default: parseInt(process.env.DAILY_SPIN_LIMIT || '10'),
    min: 0
  },
  totalSpins: {
    type: Number,
    default: 0,
    min: 0
  },
  weeklyWithdrawnAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  lastWithdrawal: {
    type: Date,
    default: null
  },
  lastResetTime: {
    type: Date,
    default: Date.now
  },
  deviceHash: {
    type: String,
    sparse: true,
    index: true
  },
  referredBy: {
    type: String,
    sparse: true,
    index: true
  },
  referralCount: {
    type: Number,
    default: 0,
    min: 0
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isBanned: {
    type: Boolean,
    default: false
  },
  chipBalance: {
    type: Number,
    default: 0,
    min: 0
  }
}, {
  timestamps: true
});

// Indexes for performance
UserSchema.index({ walletAddress: 1 });
UserSchema.index({ level: 1 });
UserSchema.index({ deviceHash: 1 });
UserSchema.index({ referredBy: 1 });
UserSchema.index({ lastResetTime: 1 });

// Methods
UserSchema.methods.calculateLevelMultiplier = function(): number {
  const maxLevel = parseInt(process.env.MAX_LEVEL || '50');
  const maxMultiplier = parseFloat(process.env.MAX_LEVEL_MULTIPLIER || '5.0');
  
  if (this.level >= maxLevel) {
    return maxMultiplier;
  }
  
  // Progressive multiplier: 1.0x at level 1, increases by 0.1x per level until maxMultiplier
  const multiplierIncrease = (maxMultiplier - 1.0) / (maxLevel - 1);
  return 1.0 + (this.level - 1) * multiplierIncrease;
};

UserSchema.methods.getTapsRequiredForNextLevel = function(): number {
  const currentLevel = this.level;
  if (currentLevel >= parseInt(process.env.MAX_LEVEL || '50')) {
    return 0; // Max level reached
  }
  
  // Calculate taps required for next level based on progressive curve
  const nextLevelTotalTaps = this.calculateTotalTapsForLevel(currentLevel + 1);
  return nextLevelTotalTaps - this.totalTaps;
};

UserSchema.methods.calculateTotalTapsForLevel = function(level: number): number {
  if (level <= 1) return 0;
  
  // Progressive curve: each level requires more taps
  // Level 2: 100, Level 3: 250, Level 4: 450, etc.
  let totalTaps = 0;
  for (let i = 2; i <= level; i++) {
    const baseTaps = 100;
    const increase = 50 * (i - 2);
    totalTaps += baseTaps + increase;
  }
  return totalTaps;
};

UserSchema.methods.checkLevelUp = function(): boolean {
  const currentLevel = this.level;
  const maxLevel = parseInt(process.env.MAX_LEVEL || '50');
  
  if (currentLevel >= maxLevel) return false;
  
  const nextLevelRequiredTaps = this.calculateTotalTapsForLevel(currentLevel + 1);
  
  if (this.totalTaps >= nextLevelRequiredTaps) {
    this.level = currentLevel + 1;
    return true;
  }
  
  return false;
};

UserSchema.methods.canWithdraw = function(): { canWithdraw: boolean; reason?: string; timeLeft?: number } {
  const weeklyLimit = parseInt(process.env.WEEKLY_WITHDRAWAL_LIMIT || '1000');
  const now = new Date();
  
  // Check if user has withdrawn in the last 7 days
  if (this.lastWithdrawal) {
    const daysSinceLastWithdrawal = Math.floor((now.getTime() - this.lastWithdrawal.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysSinceLastWithdrawal < 7) {
      const timeLeft = (7 - daysSinceLastWithdrawal) * 24 * 60 * 60 * 1000;
      return {
        canWithdraw: false,
        reason: 'Weekly withdrawal limit: Must wait 7 days between withdrawals',
        timeLeft
      };
    }
  }
  
  // Check weekly withdrawal amount limit
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay()); // Start of current week
  
  if (this.lastWithdrawal && this.lastWithdrawal >= weekStart && this.weeklyWithdrawnAmount >= weeklyLimit) {
    return {
      canWithdraw: false,
      reason: `Weekly withdrawal limit of ${weeklyLimit} $DRISHTI exceeded`
    };
  }
  
  return { canWithdraw: true };
};

UserSchema.methods.resetDailyLimits = function(): void {
  const now = new Date();
  const lastReset = this.lastResetTime;
  
  // Check if 24 hours have passed since last reset
  const hoursSinceReset = Math.floor((now.getTime() - lastReset.getTime()) / (1000 * 60 * 60));
  
  if (hoursSinceReset >= 24) {
    this.dailyTapsLeft = parseInt(process.env.DAILY_TAP_LIMIT || '2000');
    this.dailySpinsLeft = parseInt(process.env.DAILY_SPIN_LIMIT || '10');
    this.lastResetTime = now;
  }
};

UserSchema.methods.processTaps = function(taps: number): { success: boolean; message: string; earnedTokens?: number; newLevel?: number } {
  // Check if user has remaining taps
  if (this.dailyTapsLeft < taps) {
    return { success: false, message: 'Tap limit exceeded for the day' };
  }

  // Calculate reward based on level multiplier
  const levelMultiplier = this.calculateLevelMultiplier();
  const baseReward = parseFloat(process.env.BASE_TAP_REWARD || '0.001');
  const earnedTokens = taps * baseReward * levelMultiplier;

  // Update user stats
  this.totalTaps += taps;
  this.dailyTapsLeft -= taps;
  this.tokenBalance += earnedTokens;

  // Check for level-up
  let newLevel;
  if (this.checkLevelUp()) {
    newLevel = this.level;
  }

  return { success: true, message: 'Taps processed successfully', earnedTokens, newLevel };
};

export default model<IUser>('User', UserSchema);
