import { Request, Response } from 'express';
import { IApiResponse } from '../types';
interface AuthenticatedRequest extends Request {
    user?: {
        userId: string;
        walletAddress: string;
        level: number;
    };
}
export declare class SettingsController {
    static getSettingsByCategory(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static getAllSettings(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<void>;
    static updateSetting(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static createSetting(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static deleteSetting(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static getWhitelabelConfig(req: Request, res: Response<IApiResponse>): Promise<void>;
    static bulkUpdateSettings(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static exportSettings(req: AuthenticatedRequest, res: Response<IApiResponse>): Promise<void>;
}
export default SettingsController;
//# sourceMappingURL=settings.d.ts.map