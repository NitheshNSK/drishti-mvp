# DRISHTI Games MVP - API Integration Guide

## 🚀 Project Status
✅ **Contract moved to E:/drishti-games-mvp**
✅ **Server built and running with PM2**
✅ **All APIs and Socket events reviewed**
✅ **Ready for frontend integration**

## 📡 Server Information
- **Port**: 3000 (configurable via .env)
- **Base URL**: `http://localhost:3000`
- **Process Manager**: PM2 (process name: drishti-games-mvp)
- **Status**: ✅ Online and Ready

## 🔗 API Endpoints Overview

### Authentication
- **POST** `/api/auth/metamask-login` - Login with MetaMask wallet signature

### Game Routes
- **POST** `/api/game/tap` - Process tap-to-earn taps
- **GET** `/api/game/status` - Get game status for user
- **GET** `/api/game/leaderboard` - Get leaderboard
- **GET** `/api/game/tap-history` - Get tap history

### Lucky Wheel Routes
- **GET** `/api/game/wheel/config` - Get wheel configuration
- **POST** `/api/game/wheel/spin` - Spin the wheel (authenticated, rate limited)
- **GET** `/api/game/wheel/history` - Get user spin history
- **GET** `/api/game/wheel/stats` - Get wheel statistics

### Staking Routes
- **GET** `/api/staking/pools` - Get available staking pools
- **POST** `/api/staking/join` - Join a staking pool
- **POST** `/api/staking/withdraw` - Withdraw from staking
- **GET** `/api/staking/positions` - Get user staking positions
- **GET** `/api/staking/analytics` - Get staking analytics

### Referral Routes
- **POST** `/api/referral/bonus` - Process referral bonus
- **POST** `/api/referral/signup-bonus` - Process signup bonus

### Deposit Routes
- **POST** `/api/deposit/...` - Various deposit endpoints

### Admin Routes (Authenticated Admin Only)
- **GET** `/api/admin/dashboard` - Comprehensive dashboard
- **GET** `/api/admin/users/analytics` - User analytics
- **PUT** `/api/admin/users/:id/ban` - Ban/unban users
- **GET** `/api/admin/system/health` - System health metrics
- **GET** `/api/admin/export/users` - Export user data
- **GET** `/api/admin/transactions/analytics` - Transaction analytics

### Settings Routes
- **GET** `/api/settings/config` - Public configuration
- **GET** `/api/admin/settings` - All settings (Admin only)
- **PUT** `/api/admin/settings/bulk` - Bulk update settings (Admin only)
- **GET** `/api/admin/settings/export` - Export settings (Admin only)

### Health Check
- **GET** `/health` - Server health check

## 🔌 Socket.IO Events

### Client → Server Events

#### 1. `tap:perform`
Process tap-to-earn actions in real-time
```javascript
socket.emit('tap:perform', {
  taps: number // 1-50 taps per request
});
```

**Response Events:**
- `tap:result` - Success/failure result with earned tokens
- `balance:update` - Updated user balance
- `level:update` - Level progression updates
- `level:celebration` - Level up celebration event
- `error` - Error handling

#### 2. `wheel:spin`
Spin the lucky wheel
```javascript
socket.emit('wheel:spin', {
  betAmount: number,
  selectedSegments: string[],
  userSeed?: string
}, (response) => {
  // Callback with spin result
});
```

#### 3. `staking:join`
Join a staking pool
```javascript
socket.emit('staking:join', {
  poolType: string,
  amount: number
}, (response) => {
  // Callback with staking result
});
```

#### 4. `staking:withdraw`
Withdraw from staking pool
```javascript
socket.emit('staking:withdraw', {
  stakingPoolId: string,
  isEarlyWithdrawal: boolean
}, (response) => {
  // Callback with withdrawal result
});
```

#### 5. `staking:positions`
Get user staking positions
```javascript
socket.emit('staking:positions', (response) => {
  // Callback with positions data
});
```

#### 6. `user:status`
Request current user status
```javascript
socket.emit('user:status');
```

### Server → Client Events

#### 1. `tap:result`
Result of tap processing
```javascript
{
  success: boolean,
  tapsProcessed?: number,
  tokensEarned?: number,
  newLevel?: boolean,
  dailyTapsLeft?: number,
  levelMultiplier?: number,
  message?: string,
  userStats?: {
    level: number,
    totalTaps: number,
    dailyTapsLeft: number,
    tokenBalance: number,
    tapsToNextLevel: number
  }
}
```

#### 2. `balance:update`
Balance updates
```javascript
{
  tokenBalance: number,
  chipBalance?: number,
  stakedAmount?: number
}
```

#### 3. `level:update`
Level progression updates
```javascript
{
  newLevel: number,
  tapsToNext: number,
  multiplier: number
}
```

#### 4. `level:celebration`
Level up celebration
```javascript
{
  level: number,
  walletAddress: string
}
```

#### 5. `user:stats`
User statistics
```javascript
{
  level: number,
  totalTaps: number,
  dailyTapsLeft: number,
  referralCount: number,
  canWithdraw: boolean
}
```

#### 6. `error`
Error events
```javascript
{
  message: string,
  code?: string
}
```

## 🔐 Authentication

### MetaMask Login Flow
1. **GET** `/api/auth/nonce` - Get nonce for signature (if implemented)
2. **POST** `/api/auth/metamask-login` - Login with signature

**Request Body:**
```javascript
{
  signature: string,
  walletAddress: string,
  nonce: string
}
```

**Response:**
```javascript
{
  success: boolean,
  data: {
    token: string,
    userId: string,
    walletAddress: string,
    level: number
  },
  message: string
}
```

### Using Authentication
Include JWT token in headers for authenticated requests:
```javascript
headers: {
  'Authorization': `Bearer ${token}`,
  'Content-Type': 'application/json'
}
```

For Socket.IO:
```javascript
const socket = io('http://localhost:3000', {
  auth: {
    token: userToken
  }
});
```

## 🎮 Game Configuration

### Tap-to-Earn Settings
- Daily tap limit: 2000
- Base tap reward: 0.001 tokens
- Max level: 50
- Max level multiplier: 5.0x

### Lucky Wheel Settings
- Daily spin limit: 10
- Minimum bet: 10 tokens
- Wheel segments: 15
- Multipliers: Green (14x), Red (3x), Blue (2x)

### Staking Pools
- **Starter Pool**: 2% APY
- **Growth Pool**: 5% APY  
- **Power Pool**: 10% APY
- **VIP Pool**: 15% APY

## 🛠️ Rate Limiting

### API Rate Limits
- General API: 100 requests per 15 minutes
- Wheel spin: 30 spins per minute
- Wheel history: 100 requests per minute
- Wheel stats: 60 requests per minute

### Socket Events
- Tap perform: No explicit limit (handled by daily tap limits)
- Other events: Reasonable usage expected

## 📊 Error Handling

### HTTP Status Codes
- `200` - Success
- `400` - Bad Request (validation errors)
- `401` - Unauthorized (invalid token/signature)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `429` - Too Many Requests (rate limited)
- `500` - Internal Server Error

### Common Error Codes (Socket Events)
- `AUTH_REQUIRED` - Authentication required
- `INVALID_INPUT` - Invalid input data
- `USER_NOT_FOUND` - User not found
- `SERVER_ERROR` - Server processing error

## 🔧 Environment Configuration

Key environment variables needed:
```bash
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/drishti-games-mvp
JWT_SECRET=your-secret-key
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001
```

## 📱 Frontend Integration Tips

### 1. Socket.IO Connection
```javascript
import io from 'socket.io-client';

const socket = io('http://localhost:3000', {
  auth: {
    token: localStorage.getItem('authToken')
  }
});

// Handle connection events
socket.on('connect', () => {
  console.log('Connected to DRISHTI Games server');
  socket.emit('user:status'); // Get initial user status
});
```

### 2. Real-time Tap Processing
```javascript
// Handle tap action
const handleTap = (taps) => {
  socket.emit('tap:perform', { taps });
};

// Listen for results
socket.on('tap:result', (result) => {
  if (result.success) {
    updateUI({
      tokens: result.tokensEarned,
      level: result.newLevel,
      tapsLeft: result.dailyTapsLeft
    });
  }
});

socket.on('balance:update', (balanceData) => {
  updateBalance(balanceData);
});
```

### 3. Wheel Spinning
```javascript
const spinWheel = (betAmount, selectedSegments) => {
  socket.emit('wheel:spin', {
    betAmount,
    selectedSegments,
    userSeed: Math.random().toString()
  }, (response) => {
    if (response.success) {
      displayWinResult(response.result);
    } else {
      showError(response.error);
    }
  });
};
```

## 🚦 PM2 Management Commands

```bash
# Check status
pm2 status

# View logs
pm2 logs drishti-games-mvp

# Restart application
pm2 restart drishti-games-mvp

# Stop application
pm2 stop drishti-games-mvp

# Delete application
pm2 delete drishti-games-mvp
```

## 🎯 Next Steps for UI Integration

1. **Set up Socket.IO client** in your frontend framework
2. **Implement authentication flow** with MetaMask
3. **Create real-time tap-to-earn interface** using socket events
4. **Build lucky wheel component** with spinning animations
5. **Add staking interface** for pool management
6. **Implement balance and level displays** with real-time updates
7. **Add error handling and loading states**
8. **Test all socket events and API endpoints**

The server is now ready and waiting for your frontend integration! 🚀
