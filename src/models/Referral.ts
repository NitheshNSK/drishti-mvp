import { Schema, model } from 'mongoose';
import { IReferral } from '../types';

const ReferralSchema = new Schema<IReferral>({
  referrerWallet: {
    type: String,
    required: true,
    lowercase: true,
    index: true
  },
  referredWallet: {
    type: String,
    required: true,
    lowercase: true,
    index: true
  },
  deviceHash: {
    type: String,
    required: true,
    index: true
  },
  referralBonusGiven: {
    type: Boolean,
    default: false
  },
  referralTapsCompleted: {
    type: Number,
    default: 0,
    min: 0
  },
  signupBonusGiven: {
    type: Boolean,
    default: false
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  }
}, {
  timestamps: true
});

// Indexes for performance and uniqueness
ReferralSchema.index({ referrerWallet: 1, referredWallet: 1 }, { unique: true });
ReferralSchema.index({ deviceHash: 1 }, { unique: true });
ReferralSchema.index({ referredWallet: 1 });
ReferralSchema.index({ timestamp: -1 });

// Methods
ReferralSchema.methods.isEligibleForBonus = function(): boolean {
  const minTaps = parseInt(process.env.MIN_REFERRAL_TAPS || '100');
  return !this.referralBonusGiven && this.referralTapsCompleted >= minTaps;
};

ReferralSchema.methods.canClaimSignupBonus = function(): boolean {
  return !this.signupBonusGiven;
};

export default model<IReferral>('Referral', ReferralSchema);
