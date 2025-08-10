import { Request, Response } from 'express';
import { IApiResponse } from '../types';
interface AuthenticatedRequest extends Request {
    user?: {
        userId: string;
        walletAddress: string;
        level: number;
    };
}
export declare class ChallengeController {
    static getDailyChallenges(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<void>;
    static claimDailyReward(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static claimChallengeReward(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static updateChallengeProgress(userId: string, condition: string, progress: number, gameType?: string): Promise<{
        id: any;
        title: string;
        rewards: {
            tokens: number;
            chips: number;
            experience: number;
            special?: string;
        };
    }[]>;
    private static generateDailyChallenges;
    private static createDailyClaimChallenge;
    private static calculateLoginStreak;
}
export {};
//# sourceMappingURL=ChallengeController.d.ts.map