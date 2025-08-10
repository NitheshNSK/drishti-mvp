import { NextFunction, Request, Response } from 'express';
import rateLimit, { RateLimitRequestHandler } from 'express-rate-limit';

/**
 * Create a rate limiter middleware with custom options
 * @param name Unique name for rate limiter
 * @param max Maximum number of requests per windowMs
 * @param windowMs Time window in milliseconds
 * @returns Rate limiting middleware
 */
export function rateLimitMiddleware(name: string, max: number, windowMs: number): RateLimitRequestHandler {
  return rateLimit({
    windowMs,
    max, // Limit each IP to max requests per windowMs
    message: {
      error: `${name}: Too many requests, please try again later.`
    },
    keyGenerator: (req: Request): string => {
      return req.ip || 'unknown';
    },
    standardHeaders: true, // Return rate limit info in RateLimit-* headers
    legacyHeaders: false // Disable the deprecated X-RateLimit-* headers
  });
}

export default rateLimitMiddleware;

