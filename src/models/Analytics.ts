import { Schema, model, Document } from 'mongoose';

// User Action Analytics
export interface IUserAction extends Document {
  userId: string;
  sessionId: string;
  action: 'login' | 'logout' | 'tap' | 'spin' | 'stake' | 'unstake' | 'withdraw' | 'referral' | 'signup' | 'view_page' | 'api_call' | 'daily_claim' | 'challenge_claim';
  timestamp: Date;
  ipAddress: string;
  userAgent: string;
  gameData?: {
    // Tap-to-earn specific
    tapsCount?: number;
    levelBefore?: number;
    levelAfter?: number;
    tokensEarned?: number;
    
    // Lucky wheel specific
    betAmount?: number;
    spinResult?: string;
    winAmount?: number;
    wheelSegment?: string;
    
    // Staking specific
    poolType?: string;
    stakeAmount?: number;
    duration?: number;
    
    // General
    balanceBefore?: number;
    balanceAfter?: number;
  };
  result: {
    success: boolean;
    error?: string;
    processingTime?: number; // in milliseconds
  };
  metadata?: {
    deviceType?: string;
    browserName?: string;
    osName?: string;
    screenResolution?: string;
    timezone?: string;
    referrer?: string;
    pageUrl?: string;
  };
}

const UserActionSchema = new Schema<IUserAction>({
  userId: {
    type: String,
    required: true,
    index: true
  },
  sessionId: {
    type: String,
    required: true,
    index: true
  },
  action: {
    type: String,
    required: true,
    enum: ['login', 'logout', 'tap', 'spin', 'stake', 'unstake', 'withdraw', 'referral', 'signup', 'view_page', 'api_call', 'daily_claim', 'challenge_claim'],
    index: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  ipAddress: {
    type: String,
    required: true
  },
  userAgent: {
    type: String,
    required: true
  },
  gameData: {
    tapsCount: { type: Number },
    levelBefore: { type: Number },
    levelAfter: { type: Number },
    tokensEarned: { type: Number },
    betAmount: { type: Number },
    spinResult: { type: String },
    winAmount: { type: Number },
    wheelSegment: { type: String },
    poolType: { type: String },
    stakeAmount: { type: Number },
    duration: { type: Number },
    balanceBefore: { type: Number },
    balanceAfter: { type: Number }
  },
  result: {
    success: { type: Boolean, required: true },
    error: { type: String },
    processingTime: { type: Number }
  },
  metadata: {
    deviceType: { type: String },
    browserName: { type: String },
    osName: { type: String },
    screenResolution: { type: String },
    timezone: { type: String },
    referrer: { type: String },
    pageUrl: { type: String }
  }
}, {
  timestamps: true
});

// Indexes for analytics queries
UserActionSchema.index({ userId: 1, timestamp: -1 });
UserActionSchema.index({ action: 1, timestamp: -1 });
UserActionSchema.index({ sessionId: 1 });
UserActionSchema.index({ timestamp: -1 });
UserActionSchema.index({ 'result.success': 1, timestamp: -1 });

// Daily Aggregated Stats
export interface IDailyStats extends Document {
  date: Date;
  totalUsers: number;
  newUsers: number;
  activeUsers: number;
  totalTaps: number;
  totalSpins: number;
  totalTokensEarned: number;
  totalTokensSpent: number;
  totalWithdrawals: number;
  averageSessionTime: number;
  topCountries: Array<{ country: string; count: number }>;
  topDevices: Array<{ device: string; count: number }>;
  gameStats: {
    tapToEarn: {
      players: number;
      totalTaps: number;
      averageLevel: number;
      tokensDistributed: number;
    };
    luckyWheel: {
      players: number;
      totalSpins: number;
      totalBets: number;
      totalWinnings: number;
      houseEdge: number;
    };
  };
  stakingStats: {
    totalStaked: number;
    activeStakers: number;
    rewardsDistributed: number;
    poolsUtilization: Array<{ pool: string; staked: number; users: number }>;
  };
}

const DailyStatsSchema = new Schema<IDailyStats>({
  date: {
    type: Date,
    required: true,
    unique: true,
    index: true
  },
  totalUsers: { type: Number, default: 0 },
  newUsers: { type: Number, default: 0 },
  activeUsers: { type: Number, default: 0 },
  totalTaps: { type: Number, default: 0 },
  totalSpins: { type: Number, default: 0 },
  totalTokensEarned: { type: Number, default: 0 },
  totalTokensSpent: { type: Number, default: 0 },
  totalWithdrawals: { type: Number, default: 0 },
  averageSessionTime: { type: Number, default: 0 },
  topCountries: [{ country: String, count: Number }],
  topDevices: [{ device: String, count: Number }],
  gameStats: {
    tapToEarn: {
      players: { type: Number, default: 0 },
      totalTaps: { type: Number, default: 0 },
      averageLevel: { type: Number, default: 0 },
      tokensDistributed: { type: Number, default: 0 }
    },
    luckyWheel: {
      players: { type: Number, default: 0 },
      totalSpins: { type: Number, default: 0 },
      totalBets: { type: Number, default: 0 },
      totalWinnings: { type: Number, default: 0 },
      houseEdge: { type: Number, default: 0 }
    }
  },
  stakingStats: {
    totalStaked: { type: Number, default: 0 },
    activeStakers: { type: Number, default: 0 },
    rewardsDistributed: { type: Number, default: 0 },
    poolsUtilization: [{ pool: String, staked: Number, users: Number }]
  }
}, {
  timestamps: true
});

// Session Tracking
export interface ISession extends Document {
  sessionId: string;
  userId: string;
  startTime: Date;
  endTime?: Date;
  duration?: number; // in seconds
  ipAddress: string;
  userAgent: string;
  device: {
    type: string;
    os: string;
    browser: string;
  };
  actions: number; // Count of actions in this session
  pagesViewed: Array<{ page: string; timestamp: Date; timeSpent?: number }>;
  gameActivity: {
    tapsPerformed: number;
    spinsPerformed: number;
    tokensEarned: number;
    levelsGained: number;
  };
  isActive: boolean;
}

const SessionSchema = new Schema<ISession>({
  sessionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  userId: {
    type: String,
    required: true,
    index: true
  },
  startTime: {
    type: Date,
    default: Date.now,
    index: true
  },
  endTime: {
    type: Date,
    index: true
  },
  duration: {
    type: Number
  },
  ipAddress: {
    type: String,
    required: true
  },
  userAgent: {
    type: String,
    required: true
  },
  device: {
    type: { type: String },
    os: { type: String },
    browser: { type: String }
  },
  actions: {
    type: Number,
    default: 0
  },
  pagesViewed: [{
    page: String,
    timestamp: { type: Date, default: Date.now },
    timeSpent: Number
  }],
  gameActivity: {
    tapsPerformed: { type: Number, default: 0 },
    spinsPerformed: { type: Number, default: 0 },
    tokensEarned: { type: Number, default: 0 },
    levelsGained: { type: Number, default: 0 }
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Indexes for session analytics
SessionSchema.index({ userId: 1, startTime: -1 });
SessionSchema.index({ isActive: 1 });
SessionSchema.index({ startTime: -1 });

export const UserAction = model<IUserAction>('UserAction', UserActionSchema);
export const DailyStats = model<IDailyStats>('DailyStats', DailyStatsSchema);
export const Session = model<ISession>('Session', SessionSchema);

export default {
  UserAction,
  DailyStats,
  Session
};
