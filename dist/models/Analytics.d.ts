import { Document } from 'mongoose';
export interface IUserAction extends Document {
    userId: string;
    sessionId: string;
    action: 'login' | 'logout' | 'tap' | 'spin' | 'stake' | 'unstake' | 'withdraw' | 'referral' | 'signup' | 'view_page' | 'api_call' | 'daily_claim' | 'challenge_claim';
    timestamp: Date;
    ipAddress: string;
    userAgent: string;
    gameData?: {
        tapsCount?: number;
        levelBefore?: number;
        levelAfter?: number;
        tokensEarned?: number;
        betAmount?: number;
        spinResult?: string;
        winAmount?: number;
        wheelSegment?: string;
        poolType?: string;
        stakeAmount?: number;
        duration?: number;
        balanceBefore?: number;
        balanceAfter?: number;
    };
    result: {
        success: boolean;
        error?: string;
        processingTime?: number;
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
    topCountries: Array<{
        country: string;
        count: number;
    }>;
    topDevices: Array<{
        device: string;
        count: number;
    }>;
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
        poolsUtilization: Array<{
            pool: string;
            staked: number;
            users: number;
        }>;
    };
}
export interface ISession extends Document {
    sessionId: string;
    userId: string;
    startTime: Date;
    endTime?: Date;
    duration?: number;
    ipAddress: string;
    userAgent: string;
    device: {
        type: string;
        os: string;
        browser: string;
    };
    actions: number;
    pagesViewed: Array<{
        page: string;
        timestamp: Date;
        timeSpent?: number;
    }>;
    gameActivity: {
        tapsPerformed: number;
        spinsPerformed: number;
        tokensEarned: number;
        levelsGained: number;
    };
    isActive: boolean;
}
export declare const UserAction: import("mongoose").Model<IUserAction, {}, {}, {}, Document<unknown, {}, IUserAction> & IUserAction & {
    _id: import("mongoose").Types.ObjectId;
}, any>;
export declare const DailyStats: import("mongoose").Model<IDailyStats, {}, {}, {}, Document<unknown, {}, IDailyStats> & IDailyStats & {
    _id: import("mongoose").Types.ObjectId;
}, any>;
export declare const Session: import("mongoose").Model<ISession, {}, {}, {}, Document<unknown, {}, ISession> & ISession & {
    _id: import("mongoose").Types.ObjectId;
}, any>;
declare const _default: {
    UserAction: import("mongoose").Model<IUserAction, {}, {}, {}, Document<unknown, {}, IUserAction> & IUserAction & {
        _id: import("mongoose").Types.ObjectId;
    }, any>;
    DailyStats: import("mongoose").Model<IDailyStats, {}, {}, {}, Document<unknown, {}, IDailyStats> & IDailyStats & {
        _id: import("mongoose").Types.ObjectId;
    }, any>;
    Session: import("mongoose").Model<ISession, {}, {}, {}, Document<unknown, {}, ISession> & ISession & {
        _id: import("mongoose").Types.ObjectId;
    }, any>;
};
export default _default;
//# sourceMappingURL=Analytics.d.ts.map