import { Document } from 'mongoose';

// User Interface
export interface IUser extends Document {
  walletAddress: string;
  level: number;
  totalTaps: number;
  dailyTapsLeft: number;
  tokenBalance: number;
  stakedAmount: number;
  dailySpinsLeft: number;
  totalSpins: number;
  chipBalance: number;
  weeklyWithdrawnAmount: number;
  lastWithdrawal: Date;
  lastResetTime: Date;
  deviceHash?: string;
  referredBy?: string;
  referralCount: number;
  isActive: boolean;
  isBanned: boolean;
  createdAt: Date;
  updatedAt: Date;
  
  // Method signatures
  calculateLevelMultiplier(): number;
  getTapsRequiredForNextLevel(): number;
  calculateTotalTapsForLevel(level: number): number;
  checkLevelUp(): boolean;
  canWithdraw(): { canWithdraw: boolean; reason?: string; timeLeft?: number };
  resetDailyLimits(): void;
  processTaps(taps: number): { success: boolean; message: string; earnedTokens?: number; newLevel?: number };
}

// Transaction Interface
export interface ITransaction extends Document {
  userId: string;
  type: 'tap' | 'spin' | 'win' | 'loss' | 'stake' | 'unstake' | 'withdrawal' | 'referral' | 'signup_bonus' | 'deposit' | 'chip_purchase';
  amount: number;
  gameData?: {
    tapsEarned?: number;
    levelMultiplier?: number;
    spinResult?: string;
    wheelSegment?: string;
    betAmount?: number;
    winMultiplier?: number;
  };
  fees?: {
    totalFee: number;
    charityFee: number;
    liquidityFee: number;
    platformFee: number;
  };
  balanceBefore: number;
  balanceAfter: number;
  hash?: string;
  status: 'pending' | 'completed' | 'failed';
  timestamp: Date;
}

// Staking Pool Interface
export interface IStakingPool extends Document {
  userId: string;
  poolType: 'starter' | 'growth' | 'power' | 'vip';
  stakedAmount: number;
  apy: number;
  lockPeriod: number; // in days
  stakeStart: Date;
  stakeEnd: Date;
  rewardsEarned: number;
  status: 'active' | 'completed' | 'withdrawn' | 'early_withdrawal';
  createdAt: Date;
}

// Lucky Wheel Configuration
export interface IWheelConfig {
  totalSegments: number;
  greenSegments: number;
  redSegments: number;
  blueSegments: number;
  greenMultiplier: number;
  redMultiplier: number;
  blueMultiplier: number;
}

// Referral Interface
export interface IReferral extends Document {
  referrerWallet: string;
  referredWallet: string;
  deviceHash: string;
  referralBonusGiven: boolean;
  referralTapsCompleted: number;
  signupBonusGiven: boolean;
  timestamp: Date;
  
  // Method signatures
  isEligibleForBonus(): boolean;
  canClaimSignupBonus(): boolean;
}

// Level Configuration
export interface ILevelConfig {
  level: number;
  tapsRequired: number;
  totalTapsRequired: number;
  rewardMultiplier: number;
}

// Game Configuration
export interface IGameConfig extends Document {
  // Tap-to-Earn settings
  dailyTapLimit: number;
  baseTapReward: number;
  maxLevel: number;
  maxLevelMultiplier: number;
  
  // Lucky Wheel settings
  dailySpinLimit: number;
  minBetAmount: number;
  maxBetAmount: number;
  wheelConfig: IWheelConfig;
  
  // Withdrawal settings
  weeklyWithdrawalLimit: number;
  withdrawalFeePercentage: number;
  charityFeePercentage: number;
  liquidityFeePercentage: number;
  platformFeePercentage: number;
  
  // Staking settings
  stakingPools: {
    starter: { apy: number; lockPeriod: number; minLevel: number };
    growth: { apy: number; lockPeriod: number; minLevel: number };
    power: { apy: number; lockPeriod: number; minLevel: number };
    vip: { apy: number; lockPeriod: number; minLevel: number };
  };
  
  // Referral settings
  referralReward: number;
  signupBonus: number;
  minReferralTaps: number;
  deviceVerificationEnabled: boolean;
  
  isActive: boolean;
  updatedAt: Date;
}

// Admin Interface
export interface IAdmin extends Document {
  walletAddress: string;
  role: 'super_admin' | 'admin' | 'moderator';
  permissions: string[];
  isActive: boolean;
  createdAt: Date;
}

// Socket Events
export interface ISocketEvents {
  // Client to Server
  'tap:perform': (data: { taps: number }) => void;
  'wheel:spin': (data: { betAmount: number; selectedSegments: string[] }) => void;
  'staking:join': (data: { poolType: string; amount: number }) => void;
  'user:status': () => void;
  
  // Server to Client
  'tap:result': (data: { tapsProcessed: number; tokensEarned: number; newLevel?: number; dailyTapsLeft: number }) => void;
  'wheel:result': (data: { winningSegment: string; won: boolean; amount: number; multiplier?: number }) => void;
  'balance:update': (data: { tokenBalance: number; stakedAmount: number }) => void;
  'level:update': (data: { newLevel: number; tapsToNext: number; multiplier: number }) => void;
  'error': (data: { message: string; code?: string }) => void;
}

// API Response Types
export interface IApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

// Authentication
export interface IAuthRequest extends Request {
  user?: {
    userId: string;
    walletAddress: string;
    level: number;
  };
}

// Device Verification
export interface IDeviceFingerprint {
  userAgent: string;
  screenResolution: string;
  timezone: string;
  language: string;
  platform: string;
  hardwareConcurrency: number;
  deviceMemory?: number;
  colorDepth: number;
  pixelRatio: number;
  touchSupport: boolean;
  webglVendor?: string;
  webglRenderer?: string;
}

// Settings Interface
export interface ISettings extends Document {
  key: string;
  value: any;
  category: 'admin' | 'game' | 'blockchain' | 'ui' | 'security' | 'general';
  description?: string;
  isEncrypted: boolean;
  isActive: boolean;
  lastModifiedBy?: string;
}

// Settings Model Interface with static methods
export interface ISettingsModel {
  getSetting(key: string): Promise<any>;
  updateSetting(key: string, value: any, modifiedBy?: string): Promise<ISettings>;
  getSettingsByCategory(category: string): Promise<{ [key: string]: any }>;
}

// Challenge Interface
export interface IChallenge extends Document {
  userId: string;
  challengeId: string;
  type: 'tap_challenge' | 'wheel_challenge' | 'daily_claim' | 'special_event';
  gameType: 'tap-to-earn' | 'lucky-wheel' | 'both';
  title: string;
  description: string;
  requirements: {
    target: number;
    current: number;
    condition: 'tap_count' | 'spin_count' | 'win_count' | 'tokens_earned' | 'level_reached' | 'daily_login';
  };
  rewards: {
    tokens: number;
    chips: number;
    experience: number;
    special?: string;
  };
  status: 'active' | 'completed' | 'claimed' | 'expired';
  expiresAt: Date;
  completedAt?: Date;
  claimedAt?: Date;
  difficulty: 'easy' | 'medium' | 'hard' | 'legendary';
  isDaily: boolean;
  streakDay: number;
  createdAt: Date;
  updatedAt: Date;
  
  // Method signatures
  updateProgress(progress: number): boolean;
  canClaim(): boolean;
  claimRewards(): any;
  isExpired(): boolean;
}

// Chip Package Interface
export interface IChipPackage extends Document {
  packageId: string;
  name: string;
  description: string;
  tokenCost: number;
  chipReward: number;
  bonusChips: number;
  totalChips: number;
  discount: number;
  category: 'starter' | 'value' | 'premium' | 'mega' | 'special';
  isActive: boolean;
  isPopular: boolean;
  isBestValue: boolean;
  levelRequirement: number;
  purchaseLimit: {
    daily: number;
    weekly: number;
    total: number;
  };
  validFrom: Date;
  validUntil?: Date;
  displayOrder: number;
  icon: string;
  tags: string[];
  createdBy: string;
  lastModifiedBy?: string;
  createdAt: Date;
  updatedAt: Date;
  
  // Method signatures
  isAvailable(): boolean;
  canUserPurchase(userLevel: number): boolean;
  calculateSavings(): number;
}

export type GameType = 'tap-to-earn' | 'lucky-wheel';
export type TransactionType = ITransaction['type'];
export type StakingPoolType = IStakingPool['poolType'];
export type WheelSegmentColor = 'green' | 'red' | 'blue';
export type ChallengeType = IChallenge['type'];
export type ChallengeDifficulty = IChallenge['difficulty'];
export type ChallengeStatus = IChallenge['status'];
