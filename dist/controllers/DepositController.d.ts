import { Request, Response } from 'express';
import { IApiResponse } from '../types';
interface AuthenticatedRequest extends Request {
    user?: {
        userId: string;
        walletAddress: string;
        level: number;
    };
}
export declare class DepositController {
    static purchaseChips(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static requestWithdrawal(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static confirmDeposit(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static getUserBalances(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
}
export {};
//# sourceMappingURL=DepositController.d.ts.map