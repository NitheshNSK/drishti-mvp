"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.io = exports.server = exports.app = void 0;
const express_1 = __importDefault(require("express"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const compression_1 = __importDefault(require("compression"));
const morgan_1 = __importDefault(require("morgan"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const dotenv_1 = __importDefault(require("dotenv"));
const db_1 = __importDefault(require("./config/db"));
const gameSocket_1 = require("./socket/gameSocket");
const auth_1 = __importDefault(require("./routes/auth"));
const game_1 = __importDefault(require("./routes/game"));
const admin_1 = __importDefault(require("./routes/admin"));
const staking_1 = __importDefault(require("./routes/staking"));
const wheel_1 = __importDefault(require("./routes/wheel"));
const settings_1 = __importDefault(require("./routes/settings"));
const referral_1 = __importDefault(require("./routes/referral"));
const deposit_1 = __importDefault(require("./routes/deposit"));
const challenges_1 = __importDefault(require("./routes/challenges"));
const chipPackages_1 = __importDefault(require("./routes/chipPackages"));
const adminChallenges_1 = __importDefault(require("./routes/adminChallenges"));
dotenv_1.default.config();
const app = (0, express_1.default)();
exports.app = app;
const server = (0, http_1.createServer)(app);
exports.server = server;
const io = new socket_io_1.Server(server, {
    cors: {
        origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
        methods: ['GET', 'POST'],
        credentials: true
    },
    transports: ['websocket', 'polling']
});
exports.io = io;
app.use((0, helmet_1.default)({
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
app.use((0, cors_1.default)({
    origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
const limiter = (0, express_rate_limit_1.default)({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
    message: {
        error: 'Too many requests from this IP, please try again later.',
        retryAfter: Math.ceil(parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000') / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false
});
app.use('/api/', limiter);
app.use((0, compression_1.default)());
app.use((0, morgan_1.default)('combined'));
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development',
        version: '1.0.0'
    });
});
app.use('/api/auth', auth_1.default);
app.use('/api/game', game_1.default);
app.use('/api/admin', admin_1.default);
app.use('/api/staking', staking_1.default);
app.use('/api/game/wheel', wheel_1.default);
app.use('/api/referral', referral_1.default);
app.use('/api/deposit', deposit_1.default);
app.use('/api/challenges', challenges_1.default);
app.use('/api/admin/chip-packages', chipPackages_1.default);
app.use('/api/admin/challenges', adminChallenges_1.default);
app.use('/api', settings_1.default);
(0, gameSocket_1.initializeSocketHandlers)(io);
app.use((err, req, res, next) => {
    console.error('Error:', err.stack);
    const isDevelopment = process.env.NODE_ENV === 'development';
    res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: isDevelopment ? err.message : 'Something went wrong'
    });
});
app.use('*', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'Endpoint not found'
    });
});
const PORT = process.env.PORT || 3000;
const startServer = async () => {
    try {
        await (0, db_1.default)();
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
    }
    catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};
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
startServer();
//# sourceMappingURL=server.js.map