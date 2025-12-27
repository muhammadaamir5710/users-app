import { CacheEntry, CacheStats } from '../types';

/**
 * Advanced LRU (Least Recently Used) Cache implementation
 * with automatic stale entry cleanup and statistics tracking
 */
export class LRUCache<T> {
  private cache: Map<string, CacheEntry<T>>;
  private maxSize: number;
  private ttl: number; // Time to live in milliseconds
  private stats: CacheStats;
  private cleanupInterval: NodeJS.Timeout | null;

  constructor(maxSize: number = 100, ttlSeconds: number = 60) {
    this.cache = new Map();
    this.maxSize = maxSize;
    this.ttl = ttlSeconds * 1000;
    this.stats = {
      hits: 0,
      misses: 0,
      size: 0,
      totalRequests: 0,
      averageResponseTime: 0,
    };
    this.cleanupInterval = null;
    this.startBackgroundCleanup();
  }

  /**
   * Get value from cache
   */
  get(key: string): T | null {
    this.stats.totalRequests++;
    const entry = this.cache.get(key);

    if (!entry) {
      this.stats.misses++;
      return null;
    }

    // Check if entry is stale
    const now = Date.now();
    if (now - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      this.stats.size = this.cache.size;
      this.stats.misses++;
      return null;
    }

    // Update last accessed time (LRU)
    entry.lastAccessed = now;
    this.cache.delete(key);
    this.cache.set(key, entry); // Move to end (most recently used)
    
    this.stats.hits++;
    return entry.data;
  }

  /**
   * Set value in cache
   */
  set(key: string, value: T): void {
    const now = Date.now();

    // If key exists, delete it first to update position
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    // If cache is full, remove least recently used (first item)
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
      }
    }

    // Add new entry
    this.cache.set(key, {
      data: value,
      timestamp: now,
      lastAccessed: now,
    });

    this.stats.size = this.cache.size;
  }

  /**
   * Check if key exists and is not stale
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;

    const now = Date.now();
    if (now - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      this.stats.size = this.cache.size;
      return false;
    }

    return true;
  }

  /**
   * Delete specific key from cache
   */
  delete(key: string): boolean {
    const result = this.cache.delete(key);
    this.stats.size = this.cache.size;
    return result;
  }

  /**
   * Clear entire cache
   * @param resetStats - If true, also reset statistics (default: false)
   */
  clear(resetStats: boolean = false): void {
    this.cache.clear();
    this.stats.size = 0;
    
    if (resetStats) {
      this.stats.hits = 0;
      this.stats.misses = 0;
      this.stats.totalRequests = 0;
      this.stats.averageResponseTime = 0;
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return { ...this.stats };
  }

  /**
   * Update average response time
   */
  updateResponseTime(responseTime: number): void {
    const totalTime = this.stats.averageResponseTime * (this.stats.totalRequests - 1);
    this.stats.averageResponseTime = (totalTime + responseTime) / this.stats.totalRequests;
  }

  /**
   * Background task to clean up stale entries
   */
  private startBackgroundCleanup(): void {
    // Run cleanup every 30 seconds
    this.cleanupInterval = setInterval(() => {
      this.cleanupStaleEntries();
    }, 30000);
  }

  /**
   * Remove stale entries from cache
   */
  private cleanupStaleEntries(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];

    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.ttl) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.cache.delete(key));
    this.stats.size = this.cache.size;

    if (keysToDelete.length > 0) {
      console.log(`[Cache Cleanup] Removed ${keysToDelete.length} stale entries`);
    }
  }

  /**
   * Stop background cleanup (for graceful shutdown)
   */
  stopBackgroundCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Get current cache size
   */
  getSize(): number {
    return this.cache.size;
  }

  /**
   * Get all keys in cache
   */
  getKeys(): string[] {
    return Array.from(this.cache.keys());
  }
}

