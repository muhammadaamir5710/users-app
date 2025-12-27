# Quick Start Guide

Get the User Data API up and running in 5 minutes!

## Prerequisites

- Node.js 16 or higher
- npm or yarn

## Installation

### Option 1: Automated Setup (Recommended)

```bash
# Make setup script executable and run it
chmod +x scripts/setup.sh
./scripts/setup.sh
```

The script will:
- ✅ Check Node.js version
- ✅ Install dependencies
- ✅ Build TypeScript
- ✅ Make test scripts executable

### Option 2: Manual Setup

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build
```

## Start the Server

### Production Mode
```bash
npm start
```

### Development Mode (with auto-reload)
```bash
npm run dev
```

The server will start on `http://localhost:3000`

You should see:
```
=============================================================
🚀 User Data API Server Started
=============================================================
📡 Server running on: http://localhost:3000
⏰ Started at: 2024-01-01T12:00:00.000Z
=============================================================
```

## Test the API

### Quick Test

Open your browser or use curl:

```bash
# Get API info
curl http://localhost:3000

# Get a user
curl http://localhost:3000/users/1

# Check health
curl http://localhost:3000/health
```

### Run Automated Tests

```bash
# Make scripts executable (if not already done)
chmod +x scripts/*.sh

# Run all API tests
./scripts/test_api.sh

# Test performance
./scripts/test_performance.sh

# Test rate limiting
./scripts/test_rate_limit.sh
```

## Example Usage

### 1. Get User (Cache Miss)

**Request:**
```bash
curl http://localhost:3000/users/1
```

**Response:**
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

**Response Time:** ~200ms

### 2. Get User Again (Cache Hit)

**Request:**
```bash
curl http://localhost:3000/users/1
```

**Response:**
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

**Response Time:** <5ms (40x faster!)

### 3. Create New User

**Request:**
```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Bob Wilson",
    "email": "bob@example.com"
  }'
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

### 4. Check Cache Status

**Request:**
```bash
curl http://localhost:3000/cache-status
```

**Response:**
```json
{
  "cache": {
    "size": 3,
    "hits": 10,
    "misses": 3,
    "totalRequests": 13,
    "hitRate": "76.92%",
    "averageResponseTime": "25.50ms"
  },
  "performance": {
    "totalRequests": 13,
    "averageResponseTime": "25.50ms",
    "errorRate": "0.00%",
    "cacheHitRate": "76.92%",
    "errors": 0,
    "uptime": "2m 15s",
    "responseTimePercentiles": {
      "p50": "5.00ms",
      "p95": "205.00ms",
      "p99": "210.00ms"
    }
  }
}
```

### 5. Clear Cache

**Request:**
```bash
curl -X DELETE http://localhost:3000/cache
```

**Response:**
```json
{
  "message": "Cache cleared successfully",
  "previousSize": 3,
  "currentSize": 0,
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

## Test Rate Limiting

Send multiple requests quickly:

```bash
# Send 6 rapid requests (burst limit is 5)
for i in {1..6}; do
  curl http://localhost:3000/users/1
  echo ""
done
```

The 6th request should return:
```json
{
  "error": "Rate limit exceeded",
  "message": "Burst limit of 5 requests per 10 seconds exceeded. Please try again later.",
  "retryAfter": 8,
  "type": "burst_limit"
}
```

## Using Postman

1. Import `postman_collection.json` into Postman
2. The collection includes:
   - All API endpoints
   - Automated tests
   - Pre-configured requests
3. Run the entire collection or individual requests

## Docker (Optional)

### Using Docker

```bash
# Build image
docker build -t user-api .

# Run container
docker run -p 3000:3000 user-api
```

### Using Docker Compose

```bash
# Start service
docker-compose up -d

# Stop service
docker-compose down
```

## Available Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | API information |
| GET | `/users/:id` | Get user by ID |
| POST | `/users` | Create new user |
| DELETE | `/cache` | Clear cache |
| GET | `/cache-status` | Cache statistics |
| GET | `/metrics` | Prometheus metrics |
| GET | `/health` | Health check |

## Key Features

✅ **LRU Cache** - 60-second TTL with automatic cleanup
✅ **Rate Limiting** - 10 req/min + 5 req/10s burst
✅ **Async Queue** - Deduplicates concurrent requests
✅ **Monitoring** - Comprehensive metrics and statistics
✅ **TypeScript** - Full type safety
✅ **Production Ready** - Error handling, logging, Docker

## Performance Expectations

| Metric | Expected Value |
|--------|----------------|
| Cache Hit | < 5ms |
| Cache Miss | ~200ms |
| Cache Hit Rate | > 80% |
| Throughput | > 1000 req/s |

## Troubleshooting

### Server won't start

**Check Node.js version:**
```bash
node -v  # Should be 16+
```

**Reinstall dependencies:**
```bash
rm -rf node_modules package-lock.json
npm install
npm run build
```

### Port already in use

Change the port:
```bash
PORT=3001 npm start
```

### Tests failing

Make sure server is running:
```bash
# Terminal 1
npm start

# Terminal 2
./scripts/test_api.sh
```

### Rate limit issues during testing

Wait for rate limit window to reset (60 seconds) or restart the server.

## Next Steps

1. ✅ **Read the Documentation**
   - `README.md` - Comprehensive guide
   - `ARCHITECTURE.md` - Design decisions
   - `TESTING.md` - Testing guide

2. ✅ **Explore the Code**
   - `src/cache/LRUCache.ts` - Cache implementation
   - `src/middleware/rateLimiter.ts` - Rate limiting
   - `src/queue/RequestQueue.ts` - Async queue
   - `src/index.ts` - Main application

3. ✅ **Run Tests**
   - Manual testing with curl
   - Automated tests with scripts
   - Load testing with Apache Bench

4. ✅ **Monitor Performance**
   - Check `/cache-status` endpoint
   - View `/metrics` for Prometheus
   - Watch server logs

## Support

For issues or questions:
- Check `README.md` for detailed documentation
- Review `TESTING.md` for testing help
- See `ARCHITECTURE.md` for design details

## Summary

You now have a production-ready Express.js API with:
- ⚡ Fast caching (40x speedup)
- 🛡️ Rate limiting (prevents abuse)
- 🚀 Async processing (efficient concurrency)
- 📊 Monitoring (comprehensive metrics)
- 🔒 Type safety (TypeScript)

**Happy coding!** 🎉

