export declare const verifySignature: (walletAddress: string, signature: string, nonce: string) => boolean;
export declare const generateNonce: () => string;
export declare const hashDeviceFingerprint: (fingerprint: any) => string;
export declare const generateProvablyFairSeed: (userSeed?: string) => {
    serverSeed: string;
    clientSeed: string;
    timestamp: string;
    hash: string;
};
export declare const generateRandomFromSeed: (seed: string, nonce: number) => number;
export declare const calculateWheelResult: (seed: string, nonce: number, totalSegments: number) => number;
export declare const isValidEthereumAddress: (address: string) => boolean;
export declare const calculateWithdrawalFees: (amount: number) => {
    originalAmount: number;
    charityFee: number;
    liquidityFee: number;
    platformFee: number;
    totalFee: number;
    finalAmount: number;
    feePercentage: string;
};
declare const _default: {
    verifySignature: (walletAddress: string, signature: string, nonce: string) => boolean;
    generateNonce: () => string;
    hashDeviceFingerprint: (fingerprint: any) => string;
    generateProvablyFairSeed: (userSeed?: string) => {
        serverSeed: string;
        clientSeed: string;
        timestamp: string;
        hash: string;
    };
    generateRandomFromSeed: (seed: string, nonce: number) => number;
    calculateWheelResult: (seed: string, nonce: number, totalSegments: number) => number;
    isValidEthereumAddress: (address: string) => boolean;
    calculateWithdrawalFees: (amount: number) => {
        originalAmount: number;
        charityFee: number;
        liquidityFee: number;
        platformFee: number;
        totalFee: number;
        finalAmount: number;
        feePercentage: string;
    };
};
export default _default;
//# sourceMappingURL=crypto.d.ts.map