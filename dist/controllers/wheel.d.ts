import { Request, Response } from 'express';
import { IApiResponse } from '../types';
interface AuthenticatedRequest extends Request {
    user?: {
        userId: string;
        walletAddress: string;
        level: number;
    };
}
export declare class WheelController {
    static spinWheelViaSocket(user: {
        userId: string;
        walletAddress: string;
        level: number;
    }, betAmount: number, selectedSegments: string[], userSeed?: string): Promise<{
        result: {
            segmentIndex: number;
            segment: {
                color: "green" | "red" | "blue";
                multiplier: number;
            };
            userWon: boolean;
            winAmount: number;
            netAmount: number;
            betAmount: number;
        };
        provablyFair: {
            serverSeed: string;
            clientSeed: string;
            nonce: number;
            hash: string;
            verifiable: boolean;
        };
        userStats: {
            tokenBalance: number;
            chipBalance: number;
            dailySpinsLeft: number;
            totalSpins: number;
        };
    }>;
    private static wheelConfig;
    private static totalSegments;
    static getWheelConfig(req: Request, res: Response<IApiResponse>): Promise<void>;
    static spinWheel(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static getSpinHistory(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<void>;
    static getWheelStats(req: Request, res: Response<IApiResponse>): Promise<void>;
    private static validateSpinRequest;
    private static generateSegmentLayout;
    private static shuffleArray;
    private static groupSpinTransactions;
    private static calculateSegmentHitRates;
    private static logUserAction;
    private static updateSessionActivity;
}
export default WheelController;
//# sourceMappingURL=wheel.d.ts.map