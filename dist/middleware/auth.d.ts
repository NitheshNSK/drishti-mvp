import { Request, Response, NextFunction } from 'express';
import { IApiResponse } from '../types';
interface AuthenticatedRequest extends Request {
    user?: {
        userId: string;
        walletAddress: string;
        level: number;
    };
}
export declare const authenticateToken: (req: AuthenticatedRequest, res: Response<IApiResponse>, next: NextFunction) => Promise<void>;
export declare const authenticateAdmin: (req: AuthenticatedRequest, res: Response<IApiResponse>, next: NextFunction) => Promise<void>;
export declare const authenticateSocket: (socket: any, next: any) => Promise<any>;
export default authenticateToken;
//# sourceMappingURL=auth.d.ts.map