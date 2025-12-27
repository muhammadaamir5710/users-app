# User Data API - Expert-Level Express.js Application

A highly efficient Express.js API with advanced caching strategies, sophisticated rate limiting, and asynchronous processing to handle high traffic and improve performance.

## 🚀 Features

- **Advanced LRU Cache**: Least Recently Used cache with 60-second TTL and automatic stale entry cleanup
- **Sophisticated Rate Limiting**: 10 requests/minute with burst capacity of 5 requests/10 seconds
- **Asynchronous Request Queue**: Efficient handling of concurrent requests with deduplication
- **Performance Monitoring**: Comprehensive metrics tracking including response times, cache performance, and error rates
- **TypeScript**: Full type safety and maintainability
- **Prometheus-Compatible Metrics**: Export metrics for monitoring systems

## 📋 Requirements

- Node.js 16+ 
- npm or yarn

## 🛠️ Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd AI-app-backend
```

2. **Install dependencies**
```bash
npm install
```

3. **Build the project**
```bash
npm run build
```

4. **Start the server**
```bash
# Production mode
npm start

# Development mode with auto-reload
npm run dev
```

The server will start on `http://localhost:3000` by default.

## 📡 API Endpoints

### 1. GET /users/:id
Retrieve user data by ID with intelligent caching.

**Request:**
```bash
curl http://localhost:3000/users/1
```

**Response (Cache Miss):**
```json
{
  "data": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com"
  },
  "cached": false,
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

**Response (Cache Hit):**
```json
{
  "data": {
    "id": 1,
    "name": "John Doe",
    "email": "john@example.com"
  },
  "cached": true,
  "timestamp": "2024-01-01T12:00:01.000Z"
}
```

**Error Response (404):**
```json
{
  "error": "User not found",
  "message": "User with ID 999 does not exist",
  "userId": 999
}
```

### 2. POST /users
Create a new user (automatically cached).

**Request:**
```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Bob Wilson", "email": "bob@example.com"}'
```

**Response:**
```json
{
  "data": {
    "id": 4,
    "name": "Bob Wilson",
    "email": "bob@example.com"
  },
  "message": "User created successfully",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 3. DELETE /cache
Clear the entire cache manually.

**Request:**
```bash
curl -X DELETE http://localhost:3000/cache
```

**Response:**
```json
{
  "message": "Cache cleared successfully",
  "previousSize": 5,
  "currentSize": 0,
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 4. GET /cache-status
Get comprehensive cache statistics and performance metrics.

**Request:**
```bash
curl http://localhost:3000/cache-status
```

**Response:**
```json
{
  "cache": {
    "size": 3,
    "hits": 45,
    "misses": 8,
    "totalRequests": 53,
    "hitRate": "84.91%",
    "averageResponseTime": "25.50ms"
  },
  "performance": {
    "totalRequests": 53,
    "averageResponseTime": "25.50ms",
    "errorRate": "1.89%",
    "cacheHitRate": "84.91%",
    "errors": 1,
    "uptime": "5m 23s",
    "responseTimePercentiles": {
      "p50": "15.00ms",
      "p95": "205.00ms",
      "p99": "210.00ms"
    }
  },
  "queue": {
    "pendingRequests": 0,
    "pendingKeys": []
  },
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 5. GET /metrics
Prometheus-compatible metrics endpoint.

**Request:**
```bash
curl http://localhost:3000/metrics
```

**Response:**
```
# HELP api_requests_total Total number of API requests
# TYPE api_requests_total counter
api_requests_total 53

# HELP cache_hits_total Total number of cache hits
# TYPE cache_hits_total counter
cache_hits_total 45
...
```

### 6. GET /health
Health check endpoint.

**Request:**
```bash
curl http://localhost:3000/health
```

**Response:**
```json
{
  "status": "healthy",
  "uptime": 323.5,
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

## 🧪 Testing

### Basic Testing with cURL

1. **Test cache behavior:**
```bash
# First request (cache miss - ~200ms)
time curl http://localhost:3000/users/1

# Second request (cache hit - <5ms)
time curl http://localhost:3000/users/1
```

2. **Test rate limiting:**
```bash
# Send multiple requests quickly
for i in {1..15}; do
  curl http://localhost:3000/users/1
  echo ""
done
```

You should see 429 errors after exceeding the rate limit.

3. **Test concurrent requests:**
```bash
# Send 10 concurrent requests for the same user
for i in {1..10}; do
  curl http://localhost:3000/users/1 &
done
wait
```

The queue will deduplicate these requests, and only one database call will be made.

4. **Test user creation:**
```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Test User", "email": "test@example.com"}'
```

### Testing with Postman

1. Import the following collection or create requests manually
2. Test each endpoint with various scenarios
3. Use Postman's Collection Runner to simulate high traffic
4. Monitor response times and cache headers

### Load Testing

Use tools like Apache Bench or Artillery:

```bash
# Install Apache Bench
# Ubuntu/Debian: apt-get install apache2-utils
# macOS: brew install httpie

# Test with 100 requests, 10 concurrent
ab -n 100 -c 10 http://localhost:3000/users/1
```

## 🏗️ Architecture

### Caching Strategy

**LRU (Least Recently Used) Cache Implementation:**
- Maximum 100 entries
- 60-second TTL (Time To Live)
- Automatic background cleanup every 30 seconds
- Thread-safe concurrent access
- Statistics tracking (hits, misses, size)

**Cache Flow:**
1. Request arrives for user ID
2. Check if data exists in cache and is not stale
3. If cache hit: return immediately
4. If cache miss: fetch from "database" (200ms delay)
5. Store result in cache
6. Return data to client

### Rate Limiting Implementation

**Two-Tier Rate Limiting:**

1. **Per-Minute Limit**: 10 requests per minute per client
2. **Burst Capacity**: 5 requests per 10-second window

**How it works:**
- Each client (identified by IP) has separate counters
- Burst counter resets every 10 seconds
- Minute counter resets every 60 seconds
- Both limits must be satisfied for request to proceed
- Returns 429 with retry-after information when exceeded

**Headers:**
- `X-RateLimit-Limit`: Maximum requests per minute
- `X-RateLimit-Remaining`: Remaining requests in current window
- `X-RateLimit-Reset`: When the limit resets
- `X-RateLimit-Burst-Limit`: Burst capacity
- `X-RateLimit-Burst-Remaining`: Remaining burst capacity

### Asynchronous Processing

**Request Queue with Deduplication:**

The system uses a custom request queue that:
1. Detects concurrent requests for the same resource
2. Executes only one database call for duplicate requests
3. All waiting requests receive the same result
4. Prevents thundering herd problem
5. Maintains request isolation

**Example:**
```
Time: 0ms  - Request A for user:1 arrives → starts DB fetch
Time: 5ms  - Request B for user:1 arrives → waits for A
Time: 10ms - Request C for user:1 arrives → waits for A
Time: 200ms - DB fetch completes → all requests get result
```

### Performance Optimizations

1. **Concurrent Request Handling**: Queue deduplicates simultaneous requests
2. **Cache-First Strategy**: Always check cache before database
3. **Background Cleanup**: Automatic removal of stale entries
4. **Response Time Tracking**: Monitor and optimize slow endpoints
5. **Memory Management**: LRU eviction prevents unbounded growth

## 📊 Monitoring

### Built-in Monitoring

The API includes comprehensive monitoring:

1. **Cache Metrics**:
   - Hit/miss ratio
   - Current size
   - Average response time

2. **Performance Metrics**:
   - Total requests
   - Error rate
   - Response time percentiles (P50, P95, P99)
   - Uptime

3. **Queue Metrics**:
   - Pending requests
   - Active operations

### Prometheus Integration

The `/metrics` endpoint provides Prometheus-compatible metrics:

```yaml
# prometheus.yml
scrape_configs:
  - job_name: 'user-api'
    static_configs:
      - targets: ['localhost:3000']
    metrics_path: '/metrics'
    scrape_interval: 15s
```

### Logging

The application logs:
- All requests with timestamps and response times
- Cache cleanup operations
- Rate limit violations
- Queue operations
- Errors and exceptions

## 🔧 Configuration

Edit `src/index.ts` to modify:

```typescript
// Cache configuration
const userCache = new LRUCache<User>(
  100,  // Max size
  60    // TTL in seconds
);

// Rate limiter configuration
const rateLimiter = new RateLimiter(
  10,   // Max requests per minute
  5,    // Burst capacity
  10    // Burst window in seconds
);
```

## 📁 Project Structure

```
AI-app-backend/
├── src/
│   ├── cache/
│   │   └── LRUCache.ts           # LRU cache implementation
│   ├── middleware/
│   │   └── rateLimiter.ts        # Rate limiting middleware
│   ├── queue/
│   │   └── RequestQueue.ts       # Async request queue
│   ├── services/
│   │   └── userService.ts        # User service (mock DB)
│   ├── monitoring/
│   │   └── PerformanceMonitor.ts # Performance tracking
│   ├── types/
│   │   └── index.ts              # TypeScript type definitions
│   └── index.ts                  # Main Express application
├── dist/                         # Compiled JavaScript (generated)
├── package.json
├── tsconfig.json
├── .gitignore
└── README.md
```

## 🎯 Key Implementation Details

### 1. LRU Cache
- Uses JavaScript Map for O(1) lookups
- Maintains insertion order for LRU eviction
- Tracks both creation time (for TTL) and last access time (for LRU)
- Background task cleans stale entries every 30 seconds

### 2. Rate Limiting
- Per-client tracking using IP address
- Sliding window for both minute and burst limits
- Automatic cleanup of expired entries
- Informative error messages with retry-after

### 3. Request Queue
- Prevents duplicate concurrent fetches
- Promise-based deduplication
- Automatic cleanup after completion
- Maintains request isolation

### 4. Performance Monitoring
- Tracks all requests and response times
- Calculates percentiles for SLA monitoring
- Separates cache hits from misses
- Prometheus-compatible metrics export

## 🚨 Error Handling

The API provides meaningful error messages:

- **400 Bad Request**: Invalid input (e.g., invalid user ID, missing fields)
- **404 Not Found**: Resource doesn't exist
- **429 Too Many Requests**: Rate limit exceeded
- **500 Internal Server Error**: Unexpected errors

All errors include:
- Error type
- Descriptive message
- Timestamp
- Additional context when relevant

## 🔐 Security Considerations

- Input validation on all endpoints
- Rate limiting prevents abuse
- CORS enabled (configure for production)
- No sensitive data in error messages
- Graceful shutdown handling

## 🚀 Production Deployment

### Environment Variables

```bash
PORT=3000  # Server port
NODE_ENV=production
```

### Recommendations

1. Use a process manager (PM2, systemd)
2. Set up reverse proxy (nginx)
3. Configure proper CORS origins
4. Enable HTTPS
5. Set up log aggregation
6. Monitor with Prometheus + Grafana
7. Configure appropriate rate limits for your use case

### PM2 Example

```bash
npm install -g pm2
pm2 start dist/index.js --name user-api
pm2 save
pm2 startup
```

## 📈 Performance Benchmarks

Expected performance on modern hardware:

- **Cache Hit**: < 5ms response time
- **Cache Miss**: ~200ms (simulated DB delay)
- **Throughput**: 1000+ req/s (with cache hits)
- **Memory**: ~50MB base + ~1KB per cached user

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📝 License

ISC

## 👨‍💻 Author

Developed as an expert-level Express.js assignment demonstrating:
- Advanced caching strategies
- Sophisticated rate limiting
- Asynchronous processing
- Performance optimization
- Production-ready code quality

## 📞 Support

For issues or questions, please open an issue in the GitHub repository.

---

**Built with ❤️ using TypeScript and Express.js**

