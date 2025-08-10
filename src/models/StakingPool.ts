import { Schema, model } from 'mongoose';
import { IStakingPool } from '../types';

const StakingPoolSchema = new Schema<IStakingPool>({
  userId: {
    type: String,
    required: true,
    index: true
  },
  poolType: {
    type: String,
    required: true,
    enum: ['starter', 'growth', 'power', 'vip'],
    index: true
  },
  stakedAmount: {
    type: Number,
    required: true,
    min: 0
  },
  apy: {
    type: Number,
    required: true,
    min: 0
  },
  lockPeriod: {
    type: Number,
    required: true,
    min: 0
  },
  stakeStart: {
    type: Date,
    required: true,
    default: Date.now
  },
  stakeEnd: {
    type: Date,
    required: true
  },
  rewardsEarned: {
    type: Number,
    default: 0,
    min: 0
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'withdrawn', 'early_withdrawal'],
    default: 'active',
    index: true
  }
}, {
  timestamps: true
});

// Indexes for performance
StakingPoolSchema.index({ userId: 1, status: 1 });
StakingPoolSchema.index({ poolType: 1, status: 1 });
StakingPoolSchema.index({ stakeEnd: 1, status: 1 });

// Methods
StakingPoolSchema.methods.calculateRewards = function(): number {
  const now = new Date();
  const elapsedTime = Math.min(now.getTime(), this.stakeEnd.getTime()) - this.stakeStart.getTime();
  const elapsedDays = elapsedTime / (1000 * 60 * 60 * 24);
  
  // Calculate rewards based on elapsed time and APY
  const weeklyAPY = this.apy / 52; // Convert yearly to weekly
  const dailyAPY = weeklyAPY / 7; // Convert weekly to daily
  
  return (this.stakedAmount * dailyAPY * elapsedDays) / 100;
};

StakingPoolSchema.methods.isMatured = function(): boolean {
  return new Date() >= this.stakeEnd;
};

StakingPoolSchema.methods.canEarlyWithdraw = function(): boolean {
  // Allow early withdrawal for flexible pools or specific conditions
  return this.poolType === 'starter' || this.lockPeriod === 0;
};

// Pre-save middleware to calculate stakeEnd
StakingPoolSchema.pre('save', function(next) {
  if (this.isNew) {
    const stakeEnd = new Date(this.stakeStart);
    stakeEnd.setDate(stakeEnd.getDate() + this.lockPeriod);
    this.stakeEnd = stakeEnd;
  }
  next();
});

export default model<IStakingPool>('StakingPool', StakingPoolSchema);
