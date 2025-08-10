"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateWithdrawalFees = exports.isValidEthereumAddress = exports.calculateWheelResult = exports.generateRandomFromSeed = exports.generateProvablyFairSeed = exports.hashDeviceFingerprint = exports.generateNonce = exports.verifySignature = void 0;
const crypto_1 = __importDefault(require("crypto"));
const ethers_1 = require("ethers");
const verifySignature = (walletAddress, signature, nonce) => {
    try {
        const message = `Welcome to DRISHTI Games!\n\nPlease sign this message to authenticate:\n\nNonce: ${nonce}\nTimestamp: ${new Date().toISOString()}`;
        const recoveredAddress = ethers_1.ethers.verifyMessage(message, signature);
        return recoveredAddress.toLowerCase() === walletAddress.toLowerCase();
    }
    catch (error) {
        console.error('Signature verification error:', error);
        return false;
    }
};
exports.verifySignature = verifySignature;
const generateNonce = () => {
    return crypto_1.default.randomBytes(16).toString('hex');
};
exports.generateNonce = generateNonce;
const hashDeviceFingerprint = (fingerprint) => {
    const fingerprintString = JSON.stringify(fingerprint);
    return crypto_1.default.createHash('sha256').update(fingerprintString).digest('hex');
};
exports.hashDeviceFingerprint = hashDeviceFingerprint;
const generateProvablyFairSeed = (userSeed) => {
    const serverSeed = crypto_1.default.randomBytes(32).toString('hex');
    const clientSeed = userSeed || crypto_1.default.randomBytes(16).toString('hex');
    const timestamp = Date.now().toString();
    const combinedSeed = `${serverSeed}:${clientSeed}:${timestamp}`;
    const hash = crypto_1.default.createHash('sha256').update(combinedSeed).digest('hex');
    return {
        serverSeed,
        clientSeed,
        timestamp,
        hash
    };
};
exports.generateProvablyFairSeed = generateProvablyFairSeed;
const generateRandomFromSeed = (seed, nonce) => {
    const hmac = crypto_1.default.createHmac('sha256', seed);
    hmac.update(nonce.toString());
    const hash = hmac.digest('hex');
    const randomHex = hash.substring(0, 8);
    const randomInt = parseInt(randomHex, 16);
    return randomInt / 0xffffffff;
};
exports.generateRandomFromSeed = generateRandomFromSeed;
const calculateWheelResult = (seed, nonce, totalSegments) => {
    const randomValue = (0, exports.generateRandomFromSeed)(seed, nonce);
    return Math.floor(randomValue * totalSegments);
};
exports.calculateWheelResult = calculateWheelResult;
const isValidEthereumAddress = (address) => {
    return ethers_1.ethers.isAddress(address);
};
exports.isValidEthereumAddress = isValidEthereumAddress;
const calculateWithdrawalFees = (amount) => {
    const charityFeePercentage = parseFloat(process.env.CHARITY_FEE_PERCENTAGE || '1');
    const liquidityFeePercentage = parseFloat(process.env.LIQUIDITY_FEE_PERCENTAGE || '1');
    const platformFeePercentage = parseFloat(process.env.PLATFORM_FEE_PERCENTAGE || '1');
    const charityFee = (amount * charityFeePercentage) / 100;
    const liquidityFee = (amount * liquidityFeePercentage) / 100;
    const platformFee = (amount * platformFeePercentage) / 100;
    const totalFee = charityFee + liquidityFee + platformFee;
    const finalAmount = amount - totalFee;
    return {
        originalAmount: amount,
        charityFee,
        liquidityFee,
        platformFee,
        totalFee,
        finalAmount,
        feePercentage: ((totalFee / amount) * 100).toFixed(2)
    };
};
exports.calculateWithdrawalFees = calculateWithdrawalFees;
exports.default = {
    verifySignature: exports.verifySignature,
    generateNonce: exports.generateNonce,
    hashDeviceFingerprint: exports.hashDeviceFingerprint,
    generateProvablyFairSeed: exports.generateProvablyFairSeed,
    generateRandomFromSeed: exports.generateRandomFromSeed,
    calculateWheelResult: exports.calculateWheelResult,
    isValidEthereumAddress: exports.isValidEthereumAddress,
    calculateWithdrawalFees: exports.calculateWithdrawalFees
};
//# sourceMappingURL=crypto.js.map