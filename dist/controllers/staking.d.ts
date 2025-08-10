import { Request, Response } from 'express';
import { IApiResponse } from '../types';
interface AuthenticatedRequest extends Request {
    user?: {
        userId: string;
        walletAddress: string;
        level: number;
    };
}
export declare class StakingController {
    private static stakingConfigs;
    static getStakingPools(req: Request, res: Response<IApiResponse>): Promise<void>;
    static joinStakingPool(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static getUserStakingPositions(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<void>;
    static withdrawFromStaking(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static getStakingAnalytics(req: Request, res: Response<IApiResponse>): Promise<void>;
    static joinStakingPoolViaSocket(user: {
        userId: string;
        walletAddress: string;
        level: number;
    }, poolType: string, amount: number): Promise<{
        stakingPool: {
            id: any;
            poolType: "starter" | "growth" | "power" | "vip";
            stakedAmount: number;
            apy: number;
            lockPeriod: number;
            stakeStart: Date;
            stakeEnd: Date;
            estimatedRewards: number;
        };
        userStats: {
            tokenBalance: number;
            stakedAmount: number;
            totalStakingPools: number;
        };
    }>;
    static withdrawFromStakingViaSocket(user: {
        userId: string;
        walletAddress: string;
        level: number;
    }, stakingPoolId: string, isEarlyWithdrawal?: boolean): Promise<{
        withdrawal: {
            principalAmount: number;
            rewardsEarned: number;
            penalty: number;
            totalWithdrawn: number;
            isEarlyWithdrawal: boolean;
        };
        userStats: {
            tokenBalance: number;
            stakedAmount: number;
        };
    }>;
    static getUserStakingPositionsViaSocket(user: {
        userId: string;
        walletAddress: string;
        level: number;
    }): Promise<{
        currentRewards: number;
        timeRemaining: {
            days: number;
            hours: number;
            minutes: number;
        };
        canWithdraw: boolean;
        earlyWithdrawalPenalty: number;
        userId: string;
        poolType: "starter" | "growth" | "power" | "vip";
        stakedAmount: number;
        apy: number;
        lockPeriod: number;
        stakeStart: Date;
        stakeEnd: Date;
        rewardsEarned: number;
        status: "active" | "completed" | "withdrawn" | "early_withdrawal";
        createdAt: Date;
        _id: any;
        __v?: any;
        $locals: Record<string, unknown>;
        $op: "save" | "validate" | "remove" | null;
        $where: Record<string, unknown>;
        baseModelName?: string;
        collection: import("mongoose").Collection;
        db: import("mongoose").Connection;
        errors?: import("mongoose").Error.ValidationError;
        id?: any;
        isNew: boolean;
        schema: import("mongoose").Schema;
    }[]>;
    private static validateStakeRequest;
    private static calculateEstimatedRewards;
    private static calculateCurrentRewards;
    private static calculateTimeRemaining;
    private static logUserAction;
    private static updateSessionActivity;
}
export default StakingController;
//# sourceMappingURL=staking.d.ts.map