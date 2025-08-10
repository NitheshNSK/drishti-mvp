import { Request, Response } from 'express';
import Referral from '../models/Referral';
import { IApiResponse } from '../types';

export class ReferralController {
  /**
   * Validate and process referral bonus eligibility
   * @route POST /api/referral/bonus
   */
  static async processReferralBonus(req: Request, res: Response<IApiResponse>) {
    const { referredWallet } = req.body;

    try {
      const referral = await Referral.findOne({ referredWallet });

      if (!referral) {
        return res.status(404).json({
          success: false,
          message: 'Referral not found.'
        });
      }

      if (referral.isEligibleForBonus()) {
        referral.referralBonusGiven = true;
        await referral.save();
        return res.status(200).json({
          success: true,
          message: 'Referral bonus processed successfully.'
        });
      }

      res.status(400).json({
        success: false,
        message: 'Not eligible for referral bonus.'
      });
    } catch (error) {
      console.error('Referral bonus error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error processing referral bonus.'
      });
    }
  }

  /**
   * Validate and process signup bonus eligibility
   * @route POST /api/referral/signup-bonus
   */
  static async processSignupBonus(req: Request, res: Response<IApiResponse>) {
    const { referredWallet } = req.body;

    try {
      const referral = await Referral.findOne({ referredWallet });

      if (!referral) {
        return res.status(404).json({
          success: false,
          message: 'Referral not found.'
        });
      }

      if (referral.canClaimSignupBonus()) {
        referral.signupBonusGiven = true;
        await referral.save();
        return res.status(200).json({
          success: true,
          message: 'Signup bonus granted successfully.'
        });
      }

      res.status(400).json({
        success: false,
        message: 'Signup bonus already claimed.'
      });
    } catch (error) {
      console.error('Signup bonus error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error processing signup bonus.'
      });
    }
  }
}

