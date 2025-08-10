import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import { IAuthRequest, IApiResponse, IUser } from '../types';

// Extend Request interface
interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    walletAddress: string;
    level: number;
  };
}

export const authenticateToken = async (
  req: AuthenticatedRequest,
  res: Response<IApiResponse>,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      res.status(401).json({
        success: false,
        error: 'Access token required'
      });
      return;
    }

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as any;

    // Fetch user from database
    const user = await User.findById(decoded.userId);
    if (!user) {
      res.status(401).json({
        success: false,
        error: 'User not found'
      });
      return;
    }

    if (!user.isActive || user.isBanned) {
      res.status(401).json({
        success: false,
        error: 'Account is disabled or banned'
      });
      return;
    }

    // Reset daily limits if needed
    (user as any).resetDailyLimits();
    await user.save();

    // Attach user info to request
    req.user = {
      userId: user._id.toString(),
      walletAddress: user.walletAddress,
      level: user.level
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        success: false,
        error: 'Invalid or expired token'
      });
      return;
    }

    console.error('Auth middleware error:', error);
    res.status(500).json({
      success: false,
      error: 'Authentication failed'
    });
  }
};

export const authenticateAdmin = async (
  req: AuthenticatedRequest,
  res: Response<IApiResponse>,
  next: NextFunction
): Promise<void> => {
  try {
    // First check regular authentication
    await authenticateToken(req, res, () => {});
    
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
      return;
    }

    // Check if user is admin
    const adminWallets = process.env.ADMIN_WALLET_ADDRESSES?.split(',') || [];
    const isAdmin = adminWallets.includes(req.user.walletAddress);

    if (!isAdmin) {
      res.status(403).json({
        success: false,
        error: 'Admin access required'
      });
      return;
    }

    next();
  } catch (error) {
    console.error('Admin auth middleware error:', error);
    res.status(500).json({
      success: false,
      error: 'Admin authentication failed'
    });
  }
};

// Socket.IO authentication middleware
export const authenticateSocket = async (socket: any, next: any) => {
  try {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];

    if (!token) {
      return next(new Error('Authentication token required'));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as any;
    const user = await User.findById(decoded.userId);

    if (!user || !user.isActive || user.isBanned) {
      return next(new Error('Invalid user or account disabled'));
    }

    // Reset daily limits if needed
    (user as any).resetDailyLimits();
    await user.save();

    // Attach user info to socket
    socket.user = {
      userId: user._id.toString(),
      walletAddress: user.walletAddress,
      level: user.level
    };

    next();
  } catch (error) {
    console.error('Socket auth error:', error);
    next(new Error('Authentication failed'));
  }
};

export default authenticateToken;
