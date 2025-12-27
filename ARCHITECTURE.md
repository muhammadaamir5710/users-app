# Architecture Documentation

## System Overview

This document provides an in-depth explanation of the architectural decisions, implementation strategies, and design patterns used in the User Data API.

## Table of Contents

1. [Caching Strategy](#caching-strategy)
2. [Rate Limiting Implementation](#rate-limiting-implementation)
3. [Asynchronous Processing](#asynchronous-processing)
4. [Performance Optimizations](#performance-optimizations)
5. [Monitoring & Observability](#monitoring--observability)

---

## Caching Strategy

### LRU (Least Recently Used) Cache

#### Why LRU?

LRU was chosen over other caching strategies (FIFO, LFU, Random) because:

1. **Temporal Locality**: Recently accessed data is likely to be accessed again
2. **Efficient Memory Management**: Automatically evicts least useful data
3. **Predictable Behavior**: Clear eviction policy
4. **O(1) Operations**: Fast get/set operations using Map

#### Implementation Details

```typescript
class LRUCache<T> {
  private cache: Map<string, CacheEntry<T>>;
  private maxSize: number;
  private ttl: number;
}
```

**Key Features:**

1. **Time-based Expiration (TTL)**:
   - Each entry has a timestamp
   - Entries expire after 60 seconds
   - Stale entries return cache miss

2. **LRU Eviction**:
   - JavaScript Map maintains insertion order
   - On access, entry is deleted and re-inserted (moved to end)
   - First entry is always the least recently used
   - When cache is full, first entry is evicted

3. **Background Cleanup**:
   ```typescript
   setInterval(() => {
     this.cleanupStaleEntries();
   }, 30000);
   ```
   - Runs every 30 seconds
   - Removes expired entries proactively
   - Prevents memory bloat

4. **Statistics Tracking**:
   - Cache hits/misses
   - Total requests
   - Current size
   - Average response time

#### Cache Flow Diagram

```
Request → Check Cache → Hit? → Return Cached Data
                      ↓ Miss
                  Queue Request → Fetch from DB → Cache Result → Return Data
```

#### Cache Key Strategy

- Pattern: `user:{userId}`
- Simple, predictable
- Easy to invalidate specific users
- Could be extended: `user:{userId}:v{version}`

### Cache Invalidation

**Current Strategy**: Time-based (TTL)

**Alternatives Considered**:
- Event-based: Invalidate on user update
- Manual: Expose invalidation endpoint
- Hybrid: TTL + manual invalidation

**Trade-offs**:
- ✅ Simple implementation
- ✅ Predictable behavior
- ✅ No stale data after TTL
- ❌ Potential stale data within TTL window
- ❌ No way to invalidate specific entries (could be added)

---

## Rate Limiting Implementation

### Two-Tier Rate Limiting

#### Architecture

```typescript
interface RateLimitEntry {
  count: number;           // Requests in current minute
  resetTime: number;       // When minute counter resets
  burstCount: number;      // Requests in current burst window
  burstResetTime: number;  // When burst counter resets
}
```

#### Why Two Tiers?

1. **Minute Limit (10 req/min)**:
   - Prevents sustained abuse
   - Protects backend resources
   - Fair usage policy

2. **Burst Limit (5 req/10s)**:
   - Allows legitimate burst traffic
   - Prevents rapid-fire attacks
   - Smooths traffic patterns

#### Implementation Strategy

**Sliding Window Counters**:
- Each client has independent counters
- Counters reset on schedule
- Both limits must be satisfied

**Client Identification**:
```typescript
const clientId = req.ip || req.socket.remoteAddress || 'unknown';
```

**Advantages**:
- Simple implementation
- Low memory footprint
- Accurate rate limiting
- Per-client fairness

**Alternatives Considered**:

1. **Token Bucket**:
   - More complex
   - Better burst handling
   - Harder to reason about

2. **Fixed Window**:
   - Simpler
   - Edge case issues (window boundary)
   - Less accurate

3. **Sliding Log**:
   - Most accurate
   - High memory usage
   - Overkill for this use case

#### Rate Limit Headers

Following RFC 6585 and draft standards:

```
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 7
X-RateLimit-Reset: 2024-01-01T12:01:00.000Z
X-RateLimit-Burst-Limit: 5
X-RateLimit-Burst-Remaining: 3
```

#### Error Response

```json
{
  "error": "Rate limit exceeded",
  "message": "Rate limit of 10 requests per minute exceeded. Please try again later.",
  "retryAfter": 45,
  "type": "minute_limit"
}
```

---

## Asynchronous Processing

### Request Queue with Deduplication

#### The Problem

Without a queue:
```
Time 0ms:  Request A for user:1 → DB fetch starts
Time 5ms:  Request B for user:1 → DB fetch starts (duplicate!)
Time 10ms: Request C for user:1 → DB fetch starts (duplicate!)
Time 200ms: All fetches complete (wasted resources)
```

#### The Solution

With queue deduplication:
```
Time 0ms:  Request A for user:1 → DB fetch starts
Time 5ms:  Request B for user:1 → waits for A
Time 10ms: Request C for user:1 → waits for A
Time 200ms: Fetch completes → all requests get result
```

#### Implementation

```typescript
class RequestQueue<T> {
  private pendingRequests: Map<string, Promise<T>>;
  
  async process(key: string, fetcher: () => Promise<T>): Promise<T> {
    const existing = this.pendingRequests.get(key);
    if (existing) return existing;
    
    const promise = fetcher();
    this.pendingRequests.set(key, promise);
    
    try {
      return await promise;
    } finally {
      this.pendingRequests.delete(key);
    }
  }
}
```

#### Key Benefits

1. **Resource Efficiency**: One DB call instead of N
2. **Faster Response**: Subsequent requests don't wait for full DB delay
3. **Thundering Herd Prevention**: Coordinated access
4. **Memory Efficient**: Cleanup after completion

#### Edge Cases Handled

1. **Request Failure**: Error propagates to all waiting requests
2. **Timeout**: Could add timeout mechanism
3. **Cache Population**: Double-check cache inside queue
4. **Concurrent Different Keys**: Independent processing

---

## Performance Optimizations

### 1. Cache-First Strategy

Always check cache before any other operation:

```typescript
const cached = userCache.get(cacheKey);
if (cached) {
  return cached; // Fast path
}
// Slow path: fetch from DB
```

### 2. Double-Check Pattern

Inside the queue, check cache again:

```typescript
await requestQueue.process(key, async () => {
  const recheck = userCache.get(key);
  if (recheck) return recheck; // Another request cached it
  
  return await fetchFromDB();
});
```

### 3. Background Tasks

Non-blocking cleanup:
- Cache cleanup every 30s
- Rate limit cleanup every 60s
- No impact on request handling

### 4. Efficient Data Structures

- **Map** for O(1) lookups
- **LRU ordering** via Map insertion order
- **Minimal object creation**

### 5. Response Time Tracking

```typescript
const startTime = Date.now();
// ... handle request ...
const responseTime = Date.now() - startTime;
monitor.recordRequest(responseTime, isCacheHit);
```

### Performance Metrics

Expected performance:
- Cache hit: < 5ms
- Cache miss: ~200ms (DB simulation)
- Queue deduplication: Saves 200ms per duplicate request
- Memory: ~1KB per cached user

---

## Monitoring & Observability

### Three-Layer Monitoring

#### 1. Application Metrics

```typescript
class PerformanceMonitor {
  - totalRequests
  - totalResponseTime
  - errors
  - cacheHits
  - cacheMisses
}
```

#### 2. Cache Statistics

```typescript
class LRUCache {
  - hits
  - misses
  - size
  - averageResponseTime
}
```

#### 3. Queue Metrics

```typescript
class RequestQueue {
  - pendingRequests
  - pendingKeys
}
```

### Prometheus Integration

Metrics endpoint (`/metrics`) provides:

```
# Counter metrics
api_requests_total
api_errors_total
cache_hits_total
cache_misses_total

# Gauge metrics
cache_size
cache_hit_rate
api_response_time_avg
api_response_time_p50
api_response_time_p95
api_response_time_p99
```

### Percentile Calculation

```typescript
calculatePercentile(percentile: number): number {
  const sorted = [...this.responseTimes].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return sorted[index];
}
```

**Why Percentiles?**
- P50 (median): Typical user experience
- P95: 95% of users see this or better
- P99: Catches outliers and issues

### Logging Strategy

**Structured Logging**:
```
[2024-01-01T12:00:00.000Z] GET /users/1 - 200 - 5ms
[Cache Cleanup] Removed 3 stale entries
[Queue] Request for key "user:1" already in progress, waiting...
```

**What to Log**:
- ✅ Request/response (method, path, status, time)
- ✅ Cache operations (cleanup, evictions)
- ✅ Queue operations (deduplication)
- ✅ Errors with context
- ❌ Sensitive data (emails, IDs in production)

---

## Design Patterns Used

### 1. Singleton Pattern
- Single cache instance
- Single rate limiter
- Single performance monitor

### 2. Strategy Pattern
- Pluggable cache implementation
- Could swap LRU for LFU

### 3. Middleware Pattern
- Rate limiting as Express middleware
- Request logging as middleware

### 4. Promise Pattern
- Async/await throughout
- Promise-based queue

### 5. Observer Pattern
- Performance monitoring observes all requests
- Cache statistics track all operations

---

## Scalability Considerations

### Current Limitations

1. **In-Memory Storage**:
   - Limited by single process memory
   - Lost on restart
   - No sharing across instances

2. **Single Process**:
   - CPU bound by single core
   - No horizontal scaling

### Scaling Path

#### Phase 1: Multi-Process (Current → 10K req/s)
```bash
pm2 start dist/index.js -i max
```
- Use cluster mode
- Shared nothing architecture
- Load balancer distributes requests

**Challenges**:
- Cache not shared (acceptable with TTL)
- Rate limiting per process (could use Redis)

#### Phase 2: Distributed Cache (10K → 100K req/s)
```typescript
// Replace LRUCache with Redis
import Redis from 'ioredis';
const redis = new Redis();
```
- Shared cache across instances
- Atomic operations
- Pub/sub for invalidation

#### Phase 3: Distributed Rate Limiting (100K+ req/s)
```typescript
// Use Redis for rate limiting
import RedisRateLimiter from 'rate-limiter-flexible';
```
- Consistent rate limiting
- Sliding window in Redis
- Cluster-wide limits

#### Phase 4: Microservices
- Separate cache service
- Separate rate limiting service
- Message queue for async processing

---

## Testing Strategy

### Unit Tests (Recommended)

```typescript
describe('LRUCache', () => {
  test('should return null for missing key', () => {
    const cache = new LRUCache(10, 60);
    expect(cache.get('missing')).toBeNull();
  });
  
  test('should evict LRU item when full', () => {
    const cache = new LRUCache(2, 60);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3); // 'a' should be evicted
    expect(cache.get('a')).toBeNull();
  });
});
```

### Integration Tests

```typescript
describe('GET /users/:id', () => {
  test('should return user from cache on second request', async () => {
    const res1 = await request(app).get('/users/1');
    expect(res1.body.cached).toBe(false);
    
    const res2 = await request(app).get('/users/1');
    expect(res2.body.cached).toBe(true);
  });
});
```

### Load Tests

```bash
# Apache Bench
ab -n 1000 -c 10 http://localhost:3000/users/1

# Artillery
artillery quick --count 100 --num 10 http://localhost:3000/users/1
```

---

## Security Considerations

### Current Security Measures

1. **Rate Limiting**: Prevents abuse
2. **Input Validation**: Validates all inputs
3. **Error Handling**: No sensitive data in errors
4. **CORS**: Configurable origins

### Additional Recommendations

1. **Authentication**: Add JWT or API keys
2. **Authorization**: Role-based access control
3. **HTTPS**: TLS in production
4. **Helmet.js**: Security headers
5. **Request Size Limits**: Prevent large payloads
6. **SQL Injection**: Not applicable (no SQL), but validate inputs
7. **XSS**: JSON responses are safe

---

## Conclusion

This architecture demonstrates:

✅ **Production-Ready Code**: Error handling, logging, monitoring
✅ **Performance**: Sub-5ms cache hits, efficient resource usage
✅ **Scalability**: Clear path to horizontal scaling
✅ **Maintainability**: TypeScript, clear structure, documentation
✅ **Observability**: Comprehensive metrics and logging

The system is ready for production deployment with appropriate infrastructure (load balancer, Redis, monitoring).

