import { Request, Response } from 'express';
import { IApiResponse } from '../types';
interface AuthenticatedRequest extends Request {
    user?: {
        userId: string;
        walletAddress: string;
        level: number;
    };
}
export declare class TapController {
    static processTaps(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static getGameStatus(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static getLeaderboard(req: Request, res: Response<IApiResponse>): Promise<void>;
    static getTapHistory(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<void>;
    private static logUserAction;
    private static updateSessionActivity;
}
export default TapController;
//# sourceMappingURL=tap.d.ts.map