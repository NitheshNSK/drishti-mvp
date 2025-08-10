# 🎮 DRISHTI Games MVP

A comprehensive Web3 gaming platform featuring Tap-to-Earn and Lucky Wheel games with complete admin analytics.

## 📋 **Project Overview**

- **🎯 Tap-to-Earn Game**: Level-based tapping with $DRISHTI rewards
- **🎰 Lucky Wheel**: Provably fair wheel spinning with multipliers
- **💰 Database-Level Staking**: Simulated staking pools with APY rewards
- **📊 Complete Analytics**: Track every user action for admin insights
- **🔐 MetaMask Authentication**: Secure Web3 login system
- **⚡ Real-time Gaming**: Socket.io for instant game updates

## 🚀 **Quick Start**

### Prerequisites
- Node.js (v18+)
- MongoDB (local or cloud)
- Git

### Installation

1. **Clone & Setup**
```bash
git clone <your-repo>
cd drishti-games-mvp
npm install
```

2. **Environment Configuration**
```bash
cp .env.example .env
# Edit .env with your settings
```

3. **Start Development Server**
```bash
npm run dev
```

4. **Access Application**
- API: http://localhost:3000
- Health Check: http://localhost:3000/health

## 📁 **Project Structure**

```
src/
├── config/          # Database and app configuration
├── controllers/     # Business logic handlers
├── middleware/      # Authentication and security
├── models/          # MongoDB schemas
├── routes/          # API endpoints
├── socket/          # Real-time Socket.io handlers
├── types/           # TypeScript definitions
├── utils/           # Utility functions
└── server.ts        # Main application entry
```

## 🎯 **Development Milestones**

### ✅ **Milestone 1: Foundation** (COMPLETED)
- Project setup with TypeScript
- MongoDB connection
- MetaMask authentication
- JWT session management
- Security middleware
- Socket.io foundation

### 🎯 **Milestone 2: Tap-to-Earn Game** (NEXT)
- Tap processing system
- Level progression
- Real-time Socket.io events
- Analytics tracking

### 🎯 **Milestone 3: Lucky Wheel Game**
- Provably fair RNG
- Wheel mechanics
- Betting system

### 🎯 **Milestone 4: Token & Staking System**
- $DRISHTI token management
- Database-level staking pools
- Withdrawal system with fees

### 🎯 **Milestone 5: Referral System**
- Device verification
- Anti-abuse measures
- Bonus distribution

### 🎯 **Milestone 6-8: Admin Panel & Polish**
- Complete analytics dashboard
- Admin controls
- Final integration

## 🔧 **Available Scripts**

```bash
npm run dev      # Start development server with hot reload
npm run build    # Build for production
npm run start    # Start production server
npm run test     # Run tests
npm run lint     # Lint TypeScript code
npm run format   # Format code with Prettier
```

## 🎮 **API Endpoints**

### Authentication
- `POST /api/auth/metamask-login` - MetaMask wallet login

### Game (Coming in Milestone 2-3)
- `POST /api/game/tap` - Process tap actions
- `POST /api/game/wheel/spin` - Spin the wheel
- `GET /api/game/status` - Get user game status

### Staking (Coming in Milestone 4)
- `POST /api/staking/join` - Join staking pool
- `GET /api/staking/pools` - Available pools

### Admin (Coming in Milestone 6)
- `GET /api/admin/analytics` - Analytics data
- `POST /api/admin/users/:id/ban` - Ban user

## 🔌 **Socket.io Events**

### Client → Server
- `tap:perform` - Send tap actions
- `wheel:spin` - Request wheel spin
- `user:status` - Get user status

### Server → Client
- `tap:result` - Tap processing result
- `wheel:result` - Wheel spin result
- `balance:update` - Token balance update
- `level:update` - Level progression update

## 📊 **Analytics Features**

### User Action Tracking
Every user action is logged with:
- Action type and timestamp
- User session and device info
- Game-specific data
- Processing results
- Performance metrics

### Daily Aggregated Stats
- Total and active users
- Game performance metrics
- Token economy health
- Geographic distribution
- Device analytics

### Session Tracking
- User session duration
- Page views and navigation
- Game activity within session
- Device and browser info

## 🔐 **Security Features**

- **Helmet.js**: Security headers
- **Rate Limiting**: API protection
- **CORS**: Cross-origin security
- **JWT**: Secure authentication
- **Input Validation**: Data sanitization
- **Device Fingerprinting**: Anti-abuse

## 🌍 **Environment Variables**

Key configuration options:

```env
# Server
PORT=3000
NODE_ENV=development

# Database
MONGODB_URI=mongodb://localhost:27017/drishti-games-mvp

# Authentication
JWT_SECRET=your-secret-key

# Game Settings
DAILY_TAP_LIMIT=2000
DAILY_SPIN_LIMIT=10
BASE_TAP_REWARD=0.001

# Withdrawal Fees
CHARITY_FEE_PERCENTAGE=1
LIQUIDITY_FEE_PERCENTAGE=1
PLATFORM_FEE_PERCENTAGE=1
```

## 🧪 **Testing**

```bash
# Run all tests
npm run test

# Test specific components
npm run test -- --grep "authentication"
npm run test -- --grep "tap-to-earn"
```

## 📈 **Production Deployment**

1. **Build Application**
```bash
npm run build
```

2. **Set Production Environment**
```bash
export NODE_ENV=production
```

3. **Start Production Server**
```bash
npm start
```

## 🤝 **Development Workflow**

1. **Work on Milestones**: Complete each milestone fully
2. **Test Thoroughly**: Validate functionality at each step
3. **Track Analytics**: Monitor all user actions
4. **Document Changes**: Keep track of modifications
5. **Security First**: Validate security at each milestone

## 📝 **Next Steps**

Ready to start **Milestone 2: Tap-to-Earn Game**?

The next milestone will include:
- Complete tap processing system
- Real-time Socket.io events
- Level progression mechanics
- Comprehensive analytics tracking
- API endpoints for game functionality

## 🆘 **Support**

For development questions or issues:
1. Check the milestone plan in `MILESTONE_PLAN.md`
2. Review the analytics models in `src/models/Analytics.ts`
3. Test endpoints using the health check: `/health`

---

**Ready to build the future of Web3 gaming! 🚀**
