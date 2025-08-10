import { Request, Response } from 'express';
import { IApiResponse } from '../types';
interface AuthenticatedRequest extends Request {
    user?: {
        userId: string;
        walletAddress: string;
        level: number;
    };
}
export declare class AdminController {
    static getDashboardAnalytics(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<void>;
    static getUserAnalytics(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<void>;
    static toggleUserBan(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static getSystemHealth(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<void>;
    static exportUserData(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static getTransactionAnalytics(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<void>;
}
export {};
//# sourceMappingURL=AdminController.d.ts.map