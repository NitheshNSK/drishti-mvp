import { Request, Response } from 'express';
import { IApiResponse } from '../types';
export declare class ReferralController {
    static processReferralBonus(req: Request, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
    static processSignupBonus(req: Request, res: Response<IApiResponse>): Promise<Response<IApiResponse<any>, Record<string, any>> | undefined>;
}
//# sourceMappingURL=ReferralController.d.ts.map