import express, { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import { verifySignature } from '../utils/crypto';
import { IApiResponse, IUser } from '../types';

const router = express.Router();

// @route   POST /api/auth/metamask-login
// @desc    Login user using MetaMask wallet signature
// @access  Public
router.post('/metamask-login', async (req: Request, res: Response<IApiResponse>) => {
  try {
    const { signature, walletAddress, nonce } = req.body;

    if (!signature || !walletAddress || !nonce) {
      return res.status(400).json({
        success: false,
        message: 'Signature, wallet address, and nonce are required'
      });
    }

    // Validate signature
    const isValidSignature = verifySignature(walletAddress, signature, nonce);

    if (!isValidSignature) {
      return res.status(401).json({
        success: false,
        message: 'Invalid signature'
      });
    }

    // Find or create user
    const user: IUser = await User.findOneAndUpdate(
      { walletAddress },
      { $setOnInsert: { walletAddress } },
      { new: true, upsert: true }
    );

    // Generate JWT token
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error('JWT_SECRET is not configured');
    }
    
    // Use type assertion to bypass the type issue
    const token = (jwt.sign as any)(
      { userId: user._id, walletAddress: user.walletAddress },
      jwtSecret,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.status(200).json({
      success: true,
      data: { token, userId: user._id, walletAddress: user.walletAddress, level: user.level },
      message: 'Login successful'
    });
  } catch (error) {
    console.error('MetaMask login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during login'
    });
  }
});

export default router;
