import { Request, Response, NextFunction } from 'express';
import { RateLimitEntry } from '../types';

/**
 * Sophisticated Rate Limiter with burst capacity handling
 * - Allows 10 requests per minute
 * - Burst capacity of 5 requests in a 10-second window
 */
export class RateLimiter {
  private rateLimits: Map<string, RateLimitEntry>;
  private maxRequestsPerMinute: number;
  private burstCapacity: number;
  private burstWindowMs: number;
  private windowMs: number;

  constructor(
    maxRequestsPerMinute: number = 10,
    burstCapacity: number = 5,
    burstWindowSeconds: number = 10
  ) {
    this.rateLimits = new Map();
    this.maxRequestsPerMinute = maxRequestsPerMinute;
    this.burstCapacity = burstCapacity;
    this.burstWindowMs = burstWindowSeconds * 1000;
    this.windowMs = 60 * 1000; // 1 minute

    // Cleanup old entries every minute
    setInterval(() => this.cleanup(), this.windowMs);
  }

  /**
   * Get client identifier (IP address)
   */
  private getClientId(req: Request): string {
    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  /**
   * Middleware function for rate limiting
   */
  middleware = (req: Request, res: Response, next: NextFunction): void => {
    const clientId = this.getClientId(req);
    const now = Date.now();

    let entry = this.rateLimits.get(clientId);

    // Initialize entry if it doesn't exist
    if (!entry) {
      entry = {
        count: 0,
        resetTime: now + this.windowMs,
        burstCount: 0,
        burstResetTime: now + this.burstWindowMs,
      };
      this.rateLimits.set(clientId, entry);
    }

    // Reset counters if windows have expired
    if (now > entry.resetTime) {
      entry.count = 0;
      entry.resetTime = now + this.windowMs;
    }

    if (now > entry.burstResetTime) {
      entry.burstCount = 0;
      entry.burstResetTime = now + this.burstWindowMs;
    }

    // Check burst limit
    if (entry.burstCount >= this.burstCapacity) {
      const burstRetryAfter = Math.ceil((entry.burstResetTime - now) / 1000);
      res.status(429).json({
        error: 'Rate limit exceeded',
        message: `Burst limit of ${this.burstCapacity} requests per ${this.burstWindowMs / 1000} seconds exceeded. Please try again later.`,
        retryAfter: burstRetryAfter,
        type: 'burst_limit',
      });
      return;
    }

    // Check per-minute limit
    if (entry.count >= this.maxRequestsPerMinute) {
      const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
      res.status(429).json({
        error: 'Rate limit exceeded',
        message: `Rate limit of ${this.maxRequestsPerMinute} requests per minute exceeded. Please try again later.`,
        retryAfter: retryAfter,
        type: 'minute_limit',
      });
      return;
    }

    // Increment counters
    entry.count++;
    entry.burstCount++;

    // Add rate limit headers
    res.setHeader('X-RateLimit-Limit', this.maxRequestsPerMinute.toString());
    res.setHeader('X-RateLimit-Remaining', (this.maxRequestsPerMinute - entry.count).toString());
    res.setHeader('X-RateLimit-Reset', new Date(entry.resetTime).toISOString());
    res.setHeader('X-RateLimit-Burst-Limit', this.burstCapacity.toString());
    res.setHeader('X-RateLimit-Burst-Remaining', (this.burstCapacity - entry.burstCount).toString());

    next();
  };

  /**
   * Cleanup expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];

    for (const [clientId, entry] of this.rateLimits.entries()) {
      if (now > entry.resetTime && now > entry.burstResetTime) {
        keysToDelete.push(clientId);
      }
    }

    keysToDelete.forEach(key => this.rateLimits.delete(key));

    if (keysToDelete.length > 0) {
      console.log(`[Rate Limiter] Cleaned up ${keysToDelete.length} expired entries`);
    }
  }

  /**
   * Get current rate limit stats
   */
  getStats(): { totalClients: number; entries: Map<string, RateLimitEntry> } {
    return {
      totalClients: this.rateLimits.size,
      entries: new Map(this.rateLimits),
    };
  }

  /**
   * Reset rate limits for a specific client
   */
  resetClient(clientId: string): boolean {
    return this.rateLimits.delete(clientId);
  }

  /**
   * Reset all rate limits
   */
  resetAll(): void {
    this.rateLimits.clear();
  }
}

