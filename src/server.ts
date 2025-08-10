import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';

// Import configuration and utilities
import connectDB from './config/db';
import { initializeSocketHandlers } from './socket/gameSocket';

// Import routes
import authRoutes from './routes/auth';
import gameRoutes from './routes/game';
import adminRoutes from './routes/admin';
import stakingRoutes from './routes/staking';
import wheelRoutes from './routes/wheel';
import settingsRoutes from './routes/settings';
import referralRoutes from './routes/referral';
import depositRoutes from './routes/deposit';
import challengeRoutes from './routes/challenges';
import chipPackageRoutes from './routes/chipPackages';
import adminChallengeRoutes from './routes/adminChallenges';

// Load environment variables
dotenv.config();

const app = express();
const server = createServer(app);

// Socket.IO setup with CORS
const io = new Server(server, {
  cors: {
    origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
    methods: ['GET', 'POST'],
    credentials: true
  },
  transports: ['websocket', 'polling']
});

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "wss:", "ws:"]
    }
  }
}));

// CORS configuration
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'), // limit each IP to 100 requests per windowMs
  message: {
    error: 'Too many requests from this IP, please try again later.',
    retryAfter: Math.ceil(parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000') / 1000)
  },
  standardHeaders: true,
  legacyHeaders: false
});

app.use('/api/', limiter);

// General middleware
app.use(compression());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    version: '1.0.0'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/game', gameRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/staking', stakingRoutes);
app.use('/api/game/wheel', wheelRoutes);
app.use('/api/referral', referralRoutes);
app.use('/api/deposit', depositRoutes);
app.use('/api/challenges', challengeRoutes);
app.use('/api/admin/chip-packages', chipPackageRoutes);
app.use('/api/admin/challenges', adminChallengeRoutes);
app.use('/api', settingsRoutes);

// Socket.IO initialization
initializeSocketHandlers(io);

// Error handling middleware
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err.stack);
  
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: isDevelopment ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found'
  });
});

// Server initialization
const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();
    
    // Start server
    server.listen(PORT, () => {
      console.log(`
🚀 DRISHTI Games MVP Server is running!
📡 Port: ${PORT}
🌍 Environment: ${process.env.NODE_ENV || 'development'}
📊 MongoDB: Connected
🔌 Socket.IO: Enabled
🔒 Security: Enabled
⚡ Real-time gaming: Ready

API Endpoints:
- Health: http://localhost:${PORT}/health
- Auth: http://localhost:${PORT}/api/auth
- Game: http://localhost:${PORT}/api/game
- Lucky Wheel: http://localhost:${PORT}/api/game/wheel
- Staking: http://localhost:${PORT}/api/staking
- Referral: http://localhost:${PORT}/api/referral
- Deposit: http://localhost:${PORT}/api/deposit
- Admin: http://localhost:${PORT}/api/admin
- Settings: http://localhost:${PORT}/api/settings

🎰 Lucky Wheel Routes:
- GET /api/game/wheel/config - Wheel configuration
- POST /api/game/wheel/spin - Spin the wheel
- GET /api/game/wheel/history - User spin history
- GET /api/game/wheel/stats - Wheel statistics

🥇 Staking Routes:
- GET /api/staking/pools - Available staking pools
- POST /api/staking/join - Join a staking pool
- POST /api/staking/withdraw - Withdraw from staking
- GET /api/staking/positions - User staking positions
- GET /api/staking/analytics - Staking analytics

👥 Referral Routes:
- POST /api/referral/bonus - Process referral bonus
- POST /api/referral/signup-bonus - Process signup bonus

👨‍💼 Admin Routes:
- GET /api/admin/dashboard - Comprehensive dashboard
- GET /api/admin/users/analytics - User analytics
- PUT /api/admin/users/:id/ban - Ban/unban users
- GET /api/admin/system/health - System health metrics
- GET /api/admin/export/users - Export user data
- GET /api/admin/transactions/analytics - Transaction analytics

⚙️ Whitelabel Settings Routes:
- GET /api/settings/config - Public configuration
- GET /api/admin/settings - All settings (Admin)
- PUT /api/admin/settings/bulk - Bulk update (Admin)
- GET /api/admin/settings/export - Export settings (Admin)

Socket.IO Events:
- tap:perform - Handle tap actions
- wheel:spin - Handle wheel spins (real-time)
- staking:join - Join staking pools
- user:status - Get user status

Ready for Web3 gaming! 🎮
      `);
    });
    
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});

// Start the server
startServer();

export { app, server, io };
