"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DepositController = void 0;
const User_1 = __importDefault(require("../models/User"));
const Transaction_1 = __importDefault(require("../models/Transaction"));
const Settings_1 = __importDefault(require("../models/Settings"));
const Analytics_1 = require("../models/Analytics");
const uuid_1 = require("uuid");
class DepositController {
    static async purchaseChips(req, res) {
        const startTime = Date.now();
        const sessionId = req.headers['x-session-id'] || (0, uuid_1.v4)();
        try {
            const { amount } = req.body;
            const userId = req.user.userId;
            if (!amount || amount <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid chip purchase amount',
                    error: 'validation_error'
                });
            }
            const user = await User_1.default.findById(userId);
            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }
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
            const tokenBalanceBefore = user.tokenBalance;
            const chipBalanceBefore = user.chipBalance;
            user.tokenBalance -= amount;
            user.chipBalance += amount;
            await user.save();
            await Transaction_1.default.create({
                userId,
                type: 'chip_purchase',
                amount: -amount,
                gameData: {
                    chipsReceived: amount,
                    conversionRate: 1
                },
                balanceBefore: tokenBalanceBefore,
                balanceAfter: user.tokenBalance,
                status: 'completed',
                timestamp: new Date()
            });
            await Analytics_1.UserAction.create({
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
        }
        catch (error) {
            console.error('Purchase chips error:', error);
            await Analytics_1.UserAction.create({
                userId: req.user.userId,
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
    static async requestWithdrawal(req, res) {
        const startTime = Date.now();
        const sessionId = req.headers['x-session-id'] || (0, uuid_1.v4)();
        try {
            const { amount } = req.body;
            const userId = req.user.userId;
            if (!amount || amount <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid withdrawal amount',
                    error: 'validation_error'
                });
            }
            const user = await User_1.default.findById(userId);
            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }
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
            const withdrawalFeePercentage = await Settings_1.default.getSetting('withdrawal_fee_percentage') || 3;
            const charityFeePercentage = await Settings_1.default.getSetting('charity_fee_percentage') || 1;
            const liquidityFeePercentage = await Settings_1.default.getSetting('liquidity_fee_percentage') || 1;
            const platformFeePercentage = await Settings_1.default.getSetting('platform_fee_percentage') || 1;
            const totalFeePercentage = withdrawalFeePercentage + charityFeePercentage + liquidityFeePercentage + platformFeePercentage;
            const totalFee = (amount * totalFeePercentage) / 100;
            const netAmount = amount - totalFee;
            const fees = {
                totalFee,
                charityFee: (amount * charityFeePercentage) / 100,
                liquidityFee: (amount * liquidityFeePercentage) / 100,
                platformFee: (amount * platformFeePercentage) / 100
            };
            const balanceBefore = user.tokenBalance;
            user.tokenBalance -= amount;
            user.weeklyWithdrawnAmount += amount;
            user.lastWithdrawal = new Date();
            await user.save();
            const withdrawalTransaction = await Transaction_1.default.create({
                userId,
                type: 'withdrawal',
                amount: -amount,
                fees,
                balanceBefore,
                balanceAfter: user.tokenBalance,
                status: 'pending',
                timestamp: new Date()
            });
            await Analytics_1.UserAction.create({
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
        }
        catch (error) {
            console.error('Withdrawal request error:', error);
            await Analytics_1.UserAction.create({
                userId: req.user.userId,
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
    static async confirmDeposit(req, res) {
        const startTime = Date.now();
        const sessionId = req.headers['x-session-id'] || (0, uuid_1.v4)();
        try {
            const { amount, txHash } = req.body;
            const userId = req.user.userId;
            if (!amount || amount <= 0 || !txHash) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid deposit confirmation data',
                    error: 'validation_error'
                });
            }
            const user = await User_1.default.findById(userId);
            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
            }
            const balanceBefore = user.tokenBalance;
            user.tokenBalance += amount;
            await user.save();
            await Transaction_1.default.create({
                userId,
                type: 'deposit',
                amount,
                hash: txHash,
                balanceBefore,
                balanceAfter: user.tokenBalance,
                status: 'completed',
                timestamp: new Date()
            });
            await Analytics_1.UserAction.create({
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
        }
        catch (error) {
            console.error('Confirm deposit error:', error);
            await Analytics_1.UserAction.create({
                userId: req.user.userId,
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
    static async getUserBalances(req, res) {
        try {
            const userId = req.user.userId;
            const user = await User_1.default.findById(userId).select('tokenBalance chipBalance stakedAmount');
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
        }
        catch (error) {
            console.error('Get user balances error:', error);
            res.status(500).json({
                success: false,
                message: 'Server error fetching user balances'
            });
        }
    }
}
exports.DepositController = DepositController;
//# sourceMappingURL=DepositController.js.map