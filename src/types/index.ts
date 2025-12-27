/**
 * Type definitions for the User Data API
 */

export interface User {
  id: number;
  name: string;
  email: string;
}

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  lastAccessed: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  totalRequests: number;
  averageResponseTime: number;
}

export interface RateLimitEntry {
  count: number;
  resetTime: number;
  burstCount: number;
  burstResetTime: number;
}

export interface PerformanceMetrics {
  totalRequests: number;
  totalResponseTime: number;
  errors: number;
  cacheHits: number;
  cacheMisses: number;
}

