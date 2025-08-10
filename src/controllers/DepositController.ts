import { Request, Response } from 'express';
import User from '../models/User';
import Transaction from '../models/Transaction';
import Settings from '../models/Settings';
import ChipPackage from '../models/ChipPackage';
import { UserAction } from '../models/Analytics';
import { IApiResponse } from '../types';
import { v4 as uuidv4 } from 'uuid';

interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    walletAddress: string;
    level: number;
  };
}

export class DepositController {
  
  /**
   * Process chip purchase (1 token = 1 chip)
   * @route POST /api/deposit/chips
   */
  static async purchaseChips(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    const startTime = Date.now();
    const sessionId = req.headers['x-session-id'] as string || uuidv4();
    
    try {
      const { amount } = req.body;
      const userId = req.user!.userId;

      // Validate input
      if (!amount || amount <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid chip purchase amount',
          error: 'validation_error'
        });
      }

      // Get user from database
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Check if user has sufficient token balance
      if (user.tokenBalance < amount) {
        return res.status(400).json({
          success: false,
          message: 'Insufficient token balance',
          data: {
            tokenBalance: user.tokenBalance,
            requiredAmount: amount
          }
        });
      }

      // Store previous balances
      const tokenBalanceBefore = user.tokenBalance;
      const chipBalanceBefore = user.chipBalance;

      // Convert tokens to chips (1:1 ratio)
      user.tokenBalance -= amount;
      user.chipBalance += amount;
      await user.save();

      // Create transaction record
      await Transaction.create({
        userId,
        type: 'chip_purchase',
        amount: -amount, // Negative because tokens are being converted
        gameData: {
          chipsReceived: amount,
          conversionRate: 1
        },
        balanceBefore: tokenBalanceBefore,
        balanceAfter: user.tokenBalance,
        status: 'completed',
        timestamp: new Date()
      });

      // Log user action for analytics
      await UserAction.create({
        userId,
        sessionId,
        actionType: 'chip_purchase',
        actionData: {
          amount,
          tokenBalanceBefore,
          chipBalanceBefore,
          tokenBalanceAfter: user.tokenBalance,
          chipBalanceAfter: user.chipBalance
        },
        timestamp: new Date(),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        result: {
          success: true,
          processingTime: Date.now() - startTime
        }
      });

      res.status(200).json({
        success: true,
        message: `Successfully purchased ${amount} chips!`,
        data: {
          transaction: {
            amount,
            type: 'chip_purchase',
            chipsReceived: amount
          },
          userBalances: {
            tokenBalance: user.tokenBalance,
            chipBalance: user.chipBalance
          }
        }
      });

    } catch (error) {
      console.error('Purchase chips error:', error);
      
      // Log error for analytics
      await UserAction.create({
        userId: req.user!.userId,
        sessionId,
        actionType: 'chip_purchase',
        actionData: { error: error instanceof Error ? error.message : 'Unknown error' },
        timestamp: new Date(),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        result: {
          success: false,
          processingTime: Date.now() - startTime
        }
      });

      res.status(500).json({
        success: false,
        message: 'Server error processing chip purchase'
      });
    }
  }

  /**
   * Request withdrawal to admin wallet
   * @route POST /api/deposit/withdraw
   */
  static async requestWithdrawal(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    const startTime = Date.now();
    const sessionId = req.headers['x-session-id'] as string || uuidv4();
    
    try {
      const { amount } = req.body;
      const userId = req.user!.userId;

      // Validate input
      if (!amount || amount <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid withdrawal amount',
          error: 'validation_error'
        });
      }

      // Get user from database
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Check withdrawal eligibility
      const withdrawalCheck = user.canWithdraw();
      if (!withdrawalCheck.canWithdraw) {
        return res.status(400).json({
          success: false,
          message: withdrawalCheck.reason || 'Withdrawal not allowed',
          data: {
            timeLeft: withdrawalCheck.timeLeft
          }
        });
      }

      // Check if user has sufficient token balance
      if (user.tokenBalance < amount) {
        return res.status(400).json({
          success: false,
          message: 'Insufficient token balance',
          data: {
            tokenBalance: user.tokenBalance,
            requiredAmount: amount
          }
        });
      }

      // Calculate fees
      const withdrawalFeePercentage = await Settings.getSetting('withdrawal_fee_percentage') || 3;
      const charityFeePercentage = await Settings.getSetting('charity_fee_percentage') || 1;
      const liquidityFeePercentage = await Settings.getSetting('liquidity_fee_percentage') || 1;
      const platformFeePercentage = await Settings.getSetting('platform_fee_percentage') || 1;

      const totalFeePercentage = withdrawalFeePercentage + charityFeePercentage + liquidityFeePercentage + platformFeePercentage;
      const totalFee = (amount * totalFeePercentage) / 100;
      const netAmount = amount - totalFee;

      const fees = {
        totalFee,
        charityFee: (amount * charityFeePercentage) / 100,
        liquidityFee: (amount * liquidityFeePercentage) / 100,
        platformFee: (amount * platformFeePercentage) / 100
      };

      // Store previous balance
      const balanceBefore = user.tokenBalance;

      // Update user balance and withdrawal tracking
      user.tokenBalance -= amount;
      user.weeklyWithdrawnAmount += amount;
      user.lastWithdrawal = new Date();
      await user.save();

      // Create withdrawal transaction (pending admin approval)
      const withdrawalTransaction = await Transaction.create({
        userId,
        type: 'withdrawal',
        amount: -amount, // Negative because tokens are being withdrawn
        fees,
        balanceBefore,
        balanceAfter: user.tokenBalance,
        status: 'pending', // Requires admin approval
        timestamp: new Date()
      });

      // Log user action for analytics
      await UserAction.create({
        userId,
        sessionId,
        actionType: 'withdrawal_request',
        actionData: {
          amount,
          netAmount,
          fees,
          balanceBefore,
          balanceAfter: user.tokenBalance,
          transactionId: withdrawalTransaction._id
        },
        timestamp: new Date(),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        result: {
          success: true,
          processingTime: Date.now() - startTime
        }
      });

      res.status(200).json({
        success: true,
        message: 'Withdrawal request submitted successfully. Awaiting admin approval.',
        data: {
          withdrawal: {
            transactionId: withdrawalTransaction._id,
            amount,
            netAmount,
            fees,
            status: 'pending'
          },
          userBalance: {
            tokenBalance: user.tokenBalance
          }
        }
      });

    } catch (error) {
      console.error('Withdrawal request error:', error);
      
      // Log error for analytics
      await UserAction.create({
        userId: req.user!.userId,
        sessionId,
        actionType: 'withdrawal_request',
        actionData: { error: error instanceof Error ? error.message : 'Unknown error' },
        timestamp: new Date(),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        result: {
          success: false,
          processingTime: Date.now() - startTime
        }
      });

      res.status(500).json({
        success: false,
        message: 'Server error processing withdrawal request'
      });
    }
  }

  /**
   * Simulate deposit confirmation (for testing purposes)
   * In production, this would be triggered by blockchain events
   * @route POST /api/deposit/confirm
   */
  static async confirmDeposit(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    const startTime = Date.now();
    const sessionId = req.headers['x-session-id'] as string || uuidv4();
    
    try {
      const { amount, txHash } = req.body;
      const userId = req.user!.userId;

      // Validate input
      if (!amount || amount <= 0 || !txHash) {
        return res.status(400).json({
          success: false,
          message: 'Invalid deposit confirmation data',
          error: 'validation_error'
        });
      }

      // Get user from database
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      // Store previous balance
      const balanceBefore = user.tokenBalance;

      // Add deposited tokens to user balance
      user.tokenBalance += amount;
      await user.save();

      // Create deposit transaction record
      await Transaction.create({
        userId,
        type: 'deposit',
        amount, // Positive because tokens are being added
        hash: txHash,
        balanceBefore,
        balanceAfter: user.tokenBalance,
        status: 'completed',
        timestamp: new Date()
      });

      // Log user action for analytics
      await UserAction.create({
        userId,
        sessionId,
        actionType: 'deposit_confirmed',
        actionData: {
          amount,
          txHash,
          balanceBefore,
          balanceAfter: user.tokenBalance
        },
        timestamp: new Date(),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        result: {
          success: true,
          processingTime: Date.now() - startTime
        }
      });

      res.status(200).json({
        success: true,
        message: `Deposit of ${amount} tokens confirmed successfully!`,
        data: {
          deposit: {
            amount,
            txHash,
            status: 'completed'
          },
          userBalance: {
            tokenBalance: user.tokenBalance
          }
        }
      });

    } catch (error) {
      console.error('Confirm deposit error:', error);
      
      // Log error for analytics
      await UserAction.create({
        userId: req.user!.userId,
        sessionId,
        actionType: 'deposit_confirmed',
        actionData: { error: error instanceof Error ? error.message : 'Unknown error' },
        timestamp: new Date(),
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        result: {
          success: false,
          processingTime: Date.now() - startTime
        }
      });

      res.status(500).json({
        success: false,
        message: 'Server error confirming deposit'
      });
    }
  }

  /**
   * Get user balances
   * @route GET /api/deposit/balances
   */
  static async getUserBalances(req: AuthenticatedRequest, res: Response<IApiResponse>) {
    try {
      const userId = req.user!.userId;

      const user = await User.findById(userId).select('tokenBalance chipBalance stakedAmount');
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found'
        });
      }

      res.status(200).json({
        success: true,
        data: {
          tokenBalance: user.tokenBalance,
          chipBalance: user.chipBalance,
          stakedAmount: user.stakedAmount,
          totalBalance: user.tokenBalance + user.stakedAmount
        },
        message: 'User balances retrieved successfully'
      });

    } catch (error) {
      console.error('Get user balances error:', error);
      res.status(500).json({
        success: false,
        message: 'Server error fetching user balances'
      });
    }
  }
}
