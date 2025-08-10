import crypto from 'crypto';
import { ethers } from 'ethers';

/**
 * Verify MetaMask signature
 * @param walletAddress - User's wallet address
 * @param signature - Signed message from MetaMask
 * @param nonce - Nonce used for message
 * @returns Boolean indicating if signature is valid
 */
export const verifySignature = (walletAddress: string, signature: string, nonce: string): boolean => {
  try {
    // Create the message that was signed
    const message = `Welcome to DRISHTI Games!\n\nPlease sign this message to authenticate:\n\nNonce: ${nonce}\nTimestamp: ${new Date().toISOString()}`;

    // Recover the address from the signature
    const recoveredAddress = ethers.verifyMessage(message, signature);

    // Compare addresses (case-insensitive)
    return recoveredAddress.toLowerCase() === walletAddress.toLowerCase();
  } catch (error) {
    console.error('Signature verification error:', error);
    return false;
  }
};

/**
 * Generate a random nonce for MetaMask authentication
 * @returns Random nonce string
 */
export const generateNonce = (): string => {
  return crypto.randomBytes(16).toString('hex');
};

/**
 * Hash a device fingerprint for privacy
 * @param fingerprint - Device fingerprint data
 * @returns Hashed fingerprint
 */
export const hashDeviceFingerprint = (fingerprint: any): string => {
  const fingerprintString = JSON.stringify(fingerprint);
  return crypto.createHash('sha256').update(fingerprintString).digest('hex');
};

/**
 * Generate a provably fair seed for games
 * @param userSeed - Optional user-provided seed
 * @returns Object with server seed, client seed, and combined hash
 */
export const generateProvablyFairSeed = (userSeed?: string) => {
  const serverSeed = crypto.randomBytes(32).toString('hex');
  const clientSeed = userSeed || crypto.randomBytes(16).toString('hex');
  const timestamp = Date.now().toString();
  
  // Combine seeds with timestamp
  const combinedSeed = `${serverSeed}:${clientSeed}:${timestamp}`;
  const hash = crypto.createHash('sha256').update(combinedSeed).digest('hex');
  
  return {
    serverSeed,
    clientSeed,
    timestamp,
    hash
  };
};

/**
 * Generate random number from 0-1 using provably fair seed
 * @param seed - Seed string
 * @param nonce - Sequential nonce for this seed
 * @returns Random number between 0 and 1
 */
export const generateRandomFromSeed = (seed: string, nonce: number): number => {
  const hmac = crypto.createHmac('sha256', seed);
  hmac.update(nonce.toString());
  const hash = hmac.digest('hex');
  
  // Take first 8 characters and convert to number
  const randomHex = hash.substring(0, 8);
  const randomInt = parseInt(randomHex, 16);
  
  // Convert to 0-1 range
  return randomInt / 0xffffffff;
};

/**
 * Calculate wheel spin result using provably fair method
 * @param seed - Provably fair seed
 * @param nonce - Spin nonce
 * @param totalSegments - Total wheel segments
 * @returns Segment number (0-based)
 */
export const calculateWheelResult = (seed: string, nonce: number, totalSegments: number): number => {
  const randomValue = generateRandomFromSeed(seed, nonce);
  return Math.floor(randomValue * totalSegments);
};

/**
 * Validate Ethereum address format
 * @param address - Address to validate
 * @returns Boolean indicating if address is valid
 */
export const isValidEthereumAddress = (address: string): boolean => {
  return ethers.isAddress(address);
};

/**
 * Calculate withdrawal fees
 * @param amount - Withdrawal amount
 * @returns Object with fee breakdown
 */
export const calculateWithdrawalFees = (amount: number) => {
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

export default {
  verifySignature,
  generateNonce,
  hashDeviceFingerprint,
  generateProvablyFairSeed,
  generateRandomFromSeed,
  calculateWheelResult,
  isValidEthereumAddress,
  calculateWithdrawalFees
};
