import { Schema, model } from 'mongoose';
import { ITransaction } from '../types';

const TransactionSchema = new Schema<ITransaction>({
  userId: {
    type: String,
    required: true,
    index: true
  },
  type: {
    type: String,
    required: true,
    enum: ['tap', 'spin', 'win', 'loss', 'stake', 'unstake', 'withdrawal', 'referral', 'signup_bonus'],
    index: true
  },
  amount: {
    type: Number,
    required: true
  },
  gameData: {
    tapsEarned: { type: Number },
    levelMultiplier: { type: Number },
    spinResult: { type: String },
    wheelSegment: { type: String },
    betAmount: { type: Number },
    winMultiplier: { type: Number }
  },
  fees: {
    totalFee: { type: Number, default: 0 },
    charityFee: { type: Number, default: 0 },
    liquidityFee: { type: Number, default: 0 },
    platformFee: { type: Number, default: 0 }
  },
  balanceBefore: {
    type: Number,
    required: true
  },
  balanceAfter: {
    type: Number,
    required: true
  },
  hash: {
    type: String,
    sparse: true,
    index: true
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed'],
    default: 'completed',
    index: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  }
}, {
  timestamps: true
});

// Indexes for performance
TransactionSchema.index({ userId: 1, timestamp: -1 });
TransactionSchema.index({ type: 1, timestamp: -1 });
TransactionSchema.index({ status: 1 });
TransactionSchema.index({ timestamp: -1 });

export default model<ITransaction>('Transaction', TransactionSchema);
