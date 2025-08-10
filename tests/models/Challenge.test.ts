import mongoose from 'mongoose';
import Challenge from '../../src/models/Challenge';
import { IChallenge } from '../../src/types';

describe('Challenge Model', () => {
  const sampleChallenge = {
    userId: '507f1f77bcf86cd799439011',
    challengeId: 'test-challenge-123',
    type: 'tap_challenge' as const,
    gameType: 'tap-to-earn' as const,
    title: 'Test Challenge',
    description: 'Test challenge description',
    requirements: {
      target: 100,
      current: 0,
      condition: 'tap_count' as const
    },
    rewards: {
      tokens: 10,
      chips: 5,
      experience: 50
    },
    status: 'active' as const,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
    difficulty: 'easy' as const,
    isDaily: true,
    streakDay: 1
  };

  afterEach(async () => {
    await Challenge.deleteMany({});
  });

  describe('Model Creation', () => {
    it('should create a valid challenge', async () => {
      const challenge = new Challenge(sampleChallenge);
      const savedChallenge = await challenge.save();
      
      expect(savedChallenge._id).toBeDefined();
      expect(savedChallenge.title).toBe('Test Challenge');
      expect(savedChallenge.status).toBe('active');
      expect(savedChallenge.requirements.target).toBe(100);
    });

    it('should require mandatory fields', async () => {
      const challenge = new Challenge({});
      
      await expect(challenge.save()).rejects.toThrow();
    });

    it('should validate challenge type enum', async () => {
      const invalidChallenge = {
        ...sampleChallenge,
        type: 'invalid_type'
      };
      
      const challenge = new Challenge(invalidChallenge);
      await expect(challenge.save()).rejects.toThrow();
    });

    it('should validate game type enum', async () => {
      const invalidChallenge = {
        ...sampleChallenge,
        gameType: 'invalid_game'
      };
      
      const challenge = new Challenge(invalidChallenge);
      await expect(challenge.save()).rejects.toThrow();
    });

    it('should validate condition enum', async () => {
      const invalidChallenge = {
        ...sampleChallenge,
        requirements: {
          target: 100,
          current: 0,
          condition: 'invalid_condition'
        }
      };
      
      const challenge = new Challenge(invalidChallenge);
      await expect(challenge.save()).rejects.toThrow();
    });
  });

  describe('Challenge Methods', () => {
    let challenge: any;

    beforeEach(async () => {
      challenge = await Challenge.create(sampleChallenge);
    });

    describe('updateProgress', () => {
      it('should update progress correctly', () => {
        const result = challenge.updateProgress(25);
        
        expect(challenge.requirements.current).toBe(25);
        expect(result).toBe(false); // Not completed yet
        expect(challenge.status).toBe('active');
      });

      it('should complete challenge when target is reached', () => {
        const result = challenge.updateProgress(100);
        
        expect(challenge.requirements.current).toBe(100);
        expect(result).toBe(true); // Completed
        expect(challenge.status).toBe('completed');
        expect(challenge.completedAt).toBeDefined();
      });

      it('should not exceed target', () => {
        challenge.updateProgress(150);
        
        expect(challenge.requirements.current).toBe(100); // Capped at target
      });

      it('should not update if challenge is not active', () => {
        challenge.status = 'completed';
        const result = challenge.updateProgress(50);
        
        expect(result).toBe(false);
        expect(challenge.requirements.current).toBe(0); // No change
      });
    });

    describe('canClaim', () => {
      it('should return true for completed unclaimed challenge', () => {
        challenge.status = 'completed';
        challenge.claimedAt = null;
        
        expect(challenge.canClaim()).toBe(true);
      });

      it('should return false for active challenge', () => {
        challenge.status = 'active';
        
        expect(challenge.canClaim()).toBe(false);
      });

      it('should return false for already claimed challenge', () => {
        challenge.status = 'completed';
        challenge.claimedAt = new Date();
        
        expect(challenge.canClaim()).toBe(false);
      });
    });

    describe('claimRewards', () => {
      it('should claim rewards for completed challenge', () => {
        challenge.status = 'completed';
        challenge.claimedAt = null;
        
        const rewards = challenge.claimRewards();
        
        expect(rewards).toEqual({
          tokens: 10,
          chips: 5,
          experience: 50,
          special: null
        });
        expect(challenge.status).toBe('claimed');
        expect(challenge.claimedAt).toBeDefined();
      });

      it('should return null if cannot claim', () => {
        challenge.status = 'active';
        
        const rewards = challenge.claimRewards();
        
        expect(rewards).toBeNull();
      });
    });

    describe('isExpired', () => {
      it('should return false for future expiry', () => {
        challenge.expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now
        
        expect(challenge.isExpired()).toBe(false);
      });

      it('should return true for past expiry', () => {
        challenge.expiresAt = new Date(Date.now() - 60 * 60 * 1000); // 1 hour ago
        
        expect(challenge.isExpired()).toBe(true);
      });
    });
  });

  describe('Database Operations', () => {
    it('should find challenges by userId', async () => {
      await Challenge.create(sampleChallenge);
      await Challenge.create({
        ...sampleChallenge,
        challengeId: 'different-challenge',
        userId: 'different-user'
      });
      
      const userChallenges = await Challenge.find({ userId: sampleChallenge.userId });
      
      expect(userChallenges).toHaveLength(1);
      expect(userChallenges[0].userId).toBe(sampleChallenge.userId);
    });

    it('should enforce unique challengeId per user', async () => {
      await Challenge.create(sampleChallenge);
      
      const duplicateChallenge = new Challenge(sampleChallenge);
      
      await expect(duplicateChallenge.save()).rejects.toThrow();
    });

    it('should allow same challengeId for different users', async () => {
      await Challenge.create(sampleChallenge);
      
      const sameIdDifferentUser = {
        ...sampleChallenge,
        userId: 'different-user-id'
      };
      
      const challenge2 = await Challenge.create(sameIdDifferentUser);
      
      expect(challenge2._id).toBeDefined();
    });
  });

  describe('Challenge Types and Conditions', () => {
    const challengeTypes = ['tap_challenge', 'wheel_challenge', 'daily_claim', 'special_event'];
    const gameTypes = ['tap-to-earn', 'lucky-wheel', 'both'];
    const conditions = ['tap_count', 'spin_count', 'win_count', 'tokens_earned', 'level_reached', 'daily_login'];
    const difficulties = ['easy', 'medium', 'hard', 'legendary'];

    it('should accept all valid challenge types', async () => {
      for (const type of challengeTypes) {
        const challenge = await Challenge.create({
          ...sampleChallenge,
          challengeId: `test-${type}`,
          type
        });
        expect(challenge.type).toBe(type);
      }
    });

    it('should accept all valid game types', async () => {
      for (const gameType of gameTypes) {
        const challenge = await Challenge.create({
          ...sampleChallenge,
          challengeId: `test-${gameType}`,
          gameType
        });
        expect(challenge.gameType).toBe(gameType);
      }
    });

    it('should accept all valid conditions', async () => {
      for (const condition of conditions) {
        const challenge = await Challenge.create({
          ...sampleChallenge,
          challengeId: `test-${condition}`,
          requirements: {
            ...sampleChallenge.requirements,
            condition
          }
        });
        expect(challenge.requirements.condition).toBe(condition);
      }
    });

    it('should accept all valid difficulties', async () => {
      for (const difficulty of difficulties) {
        const challenge = await Challenge.create({
          ...sampleChallenge,
          challengeId: `test-${difficulty}`,
          difficulty
        });
        expect(challenge.difficulty).toBe(difficulty);
      }
    });
  });
});
