# Testing Guide

This document provides comprehensive testing instructions for the User Data API.

## Table of Contents

1. [Quick Start](#quick-start)
2. [Manual Testing](#manual-testing)
3. [Performance Testing](#performance-testing)
4. [Load Testing](#load-testing)
5. [Test Scenarios](#test-scenarios)

---

## Quick Start

### Start the Server

```bash
# Install dependencies
npm install

# Build the project
npm run build

# Start the server
npm start
```

The server will be available at `http://localhost:3000`.

---

## Manual Testing

### Test 1: Basic User Retrieval

**Test cache miss (first request):**
```bash
curl -w "\nTime: %{time_total}s\n" http://localhost:3000/users/1
```

Expected output:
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
Time: 0.205s
```

**Test cache hit (second request):**
```bash
curl -w "\nTime: %{time_total}s\n" http://localhost:3000/users/1
```

Expected output:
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
Time: 0.005s
```

**Observation**: Cache hit should be ~40x faster than cache miss.

---

### Test 2: User Not Found

```bash
curl -i http://localhost:3000/users/999
```

Expected output:
```
HTTP/1.1 404 Not Found
Content-Type: application/json

{
  "error": "User not found",
  "message": "User with ID 999 does not exist",
  "userId": 999
}
```

---

### Test 3: Invalid User ID

```bash
curl -i http://localhost:3000/users/abc
```

Expected output:
```
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": "Invalid user ID",
  "message": "User ID must be a positive integer"
}
```

---

### Test 4: Create New User

```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Bob Wilson",
    "email": "bob@example.com"
  }'
```

Expected output:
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

**Verify the user is cached:**
```bash
curl http://localhost:3000/users/4
```

Should return `"cached": true` immediately.

---

### Test 5: Create User - Validation Errors

**Missing name:**
```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com"}'
```

Expected: 400 Bad Request

**Invalid email:**
```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Test", "email": "invalid"}'
```

Expected: 400 Bad Request

---

### Test 6: Rate Limiting

**Test burst limit (5 requests in 10 seconds):**
```bash
for i in {1..6}; do
  echo "Request $i:"
  curl -i http://localhost:3000/users/1 2>/dev/null | head -n 1
  echo ""
done
```

Expected output:
```
Request 1: HTTP/1.1 200 OK
Request 2: HTTP/1.1 200 OK
Request 3: HTTP/1.1 200 OK
Request 4: HTTP/1.1 200 OK
Request 5: HTTP/1.1 200 OK
Request 6: HTTP/1.1 429 Too Many Requests
```

**Test minute limit (10 requests per minute):**
```bash
for i in {1..12}; do
  echo "Request $i:"
  curl -i http://localhost:3000/users/1 2>/dev/null | head -n 1
  sleep 1
done
```

Expected: Requests 11 and 12 should return 429.

**Check rate limit headers:**
```bash
curl -i http://localhost:3000/users/1 2>/dev/null | grep -i ratelimit
```

Expected output:
```
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 9
X-RateLimit-Reset: 2024-01-01T12:01:00.000Z
X-RateLimit-Burst-Limit: 5
X-RateLimit-Burst-Remaining: 4
```

---

### Test 7: Cache Management

**Check cache status:**
```bash
curl http://localhost:3000/cache-status | jq
```

Expected output:
```json
{
  "cache": {
    "size": 3,
    "hits": 10,
    "misses": 3,
    "totalRequests": 13,
    "hitRate": "76.92%",
    "averageResponseTime": "45.23ms"
  },
  "performance": {
    "totalRequests": 13,
    "averageResponseTime": "45.23ms",
    "errorRate": "0.00%",
    "cacheHitRate": "76.92%",
    "errors": 0,
    "uptime": "2m 15s",
    "responseTimePercentiles": {
      "p50": "5.00ms",
      "p95": "205.00ms",
      "p99": "210.00ms"
    }
  },
  "queue": {
    "pendingRequests": 0,
    "pendingKeys": []
  }
}
```

**Clear cache:**
```bash
curl -X DELETE http://localhost:3000/cache
```

Expected output:
```json
{
  "message": "Cache cleared successfully",
  "previousSize": 3,
  "currentSize": 0,
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

**Verify cache is cleared:**
```bash
curl http://localhost:3000/users/1
```

Should return `"cached": false` (cache miss).

---

### Test 8: Concurrent Requests (Queue Deduplication)

**Send 10 concurrent requests for the same user:**
```bash
for i in {1..10}; do
  curl -s http://localhost:3000/users/1 > /dev/null &
done
wait
echo "All requests completed"
```

**Check server logs:**
You should see:
```
[Queue] Processing request for key "user:1"
[Queue] Request for key "user:1" already in progress, waiting...
[Queue] Request for key "user:1" already in progress, waiting...
...
[Queue] Request for key "user:1" completed successfully
```

Only ONE database call should be made, even though 10 requests were sent.

---

### Test 9: Cache TTL (Time-based Expiration)

**Create a cached entry:**
```bash
curl http://localhost:3000/users/1
```

**Wait 65 seconds (TTL is 60 seconds):**
```bash
sleep 65
```

**Request again:**
```bash
curl http://localhost:3000/users/1
```

Expected: `"cached": false` (cache miss due to TTL expiration)

---

### Test 10: Monitoring Endpoints

**Health check:**
```bash
curl http://localhost:3000/health
```

Expected output:
```json
{
  "status": "healthy",
  "uptime": 123.45,
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

**Prometheus metrics:**
```bash
curl http://localhost:3000/metrics
```

Expected output:
```
# HELP api_requests_total Total number of API requests
# TYPE api_requests_total counter
api_requests_total 25

# HELP cache_hits_total Total number of cache hits
# TYPE cache_hits_total counter
cache_hits_total 18
...
```

---

## Performance Testing

### Measure Response Times

**Script: `test_performance.sh`**
```bash
#!/bin/bash

echo "Testing cache miss performance..."
curl -w "Time: %{time_total}s\n" -o /dev/null -s http://localhost:3000/users/1

echo "Testing cache hit performance..."
for i in {1..10}; do
  curl -w "Time: %{time_total}s\n" -o /dev/null -s http://localhost:3000/users/1
done
```

Expected results:
- Cache miss: ~0.200s
- Cache hit: ~0.005s (40x faster)

---

### Measure Cache Effectiveness

**Script: `test_cache_effectiveness.sh`**
```bash
#!/bin/bash

# Clear cache
curl -X DELETE http://localhost:3000/cache -s > /dev/null

# Make 100 requests to 3 different users
for i in {1..100}; do
  USER_ID=$((1 + RANDOM % 3))
  curl -s http://localhost:3000/users/$USER_ID > /dev/null
done

# Check cache status
curl http://localhost:3000/cache-status | jq '.cache.hitRate'
```

Expected: Cache hit rate > 95%

---

## Load Testing

### Using Apache Bench

**Install:**
```bash
# Ubuntu/Debian
sudo apt-get install apache2-utils

# macOS
brew install httpie
```

**Test 1: Sustained Load**
```bash
ab -n 1000 -c 10 http://localhost:3000/users/1
```

Parameters:
- `-n 1000`: 1000 total requests
- `-c 10`: 10 concurrent requests

Expected output:
```
Requests per second:    200.00 [#/sec] (mean)
Time per request:       50.000 [ms] (mean)
Time per request:       5.000 [ms] (mean, across all concurrent requests)
```

**Test 2: High Concurrency**
```bash
ab -n 1000 -c 50 http://localhost:3000/users/1
```

**Test 3: Rate Limit Testing**
```bash
ab -n 100 -c 1 -i http://localhost:3000/users/1
```

Expected: Some requests will return 429 (rate limited).

---

### Using Artillery

**Install:**
```bash
npm install -g artillery
```

**Create test config: `artillery-test.yml`**
```yaml
config:
  target: "http://localhost:3000"
  phases:
    - duration: 60
      arrivalRate: 10
      name: "Warm up"
    - duration: 120
      arrivalRate: 50
      name: "Sustained load"
    - duration: 60
      arrivalRate: 100
      name: "Spike"

scenarios:
  - name: "Get user"
    flow:
      - get:
          url: "/users/{{ $randomNumber(1, 3) }}"
```

**Run test:**
```bash
artillery run artillery-test.yml
```

**Quick test:**
```bash
artillery quick --count 100 --num 10 http://localhost:3000/users/1
```

---

## Test Scenarios

### Scenario 1: Normal Usage

**Objective**: Simulate typical API usage

**Steps**:
1. Retrieve users 1, 2, 3 (cache misses)
2. Retrieve users 1, 2, 3 again (cache hits)
3. Create a new user
4. Retrieve the new user (cache hit)
5. Check cache status

**Expected Results**:
- Cache hit rate: ~50%
- All requests successful
- Response times: <5ms for cache hits, ~200ms for misses

---

### Scenario 2: High Traffic Burst

**Objective**: Test burst rate limiting

**Steps**:
1. Send 10 requests in rapid succession
2. Observe rate limiting after 5 requests

**Expected Results**:
- First 5 requests: 200 OK
- Next 5 requests: 429 Too Many Requests
- Rate limit headers present

---

### Scenario 3: Cache Expiration

**Objective**: Verify TTL behavior

**Steps**:
1. Request user 1 (cache miss)
2. Request user 1 (cache hit)
3. Wait 65 seconds
4. Request user 1 (cache miss)

**Expected Results**:
- Cache expires after 60 seconds
- Fresh data fetched after expiration

---

### Scenario 4: Concurrent Requests

**Objective**: Test queue deduplication

**Steps**:
1. Clear cache
2. Send 20 concurrent requests for user 1
3. Check server logs

**Expected Results**:
- Only 1 database call made
- All 20 requests receive the same data
- Queue deduplication working

---

### Scenario 5: Error Handling

**Objective**: Test error scenarios

**Steps**:
1. Request non-existent user (404)
2. Request with invalid ID (400)
3. Create user with missing data (400)
4. Exceed rate limit (429)

**Expected Results**:
- Appropriate error codes
- Meaningful error messages
- No server crashes

---

## Automated Test Script

**Complete test script: `run_tests.sh`**
```bash
#!/bin/bash

BASE_URL="http://localhost:3000"
PASS=0
FAIL=0

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

test_endpoint() {
  local name=$1
  local method=$2
  local endpoint=$3
  local expected_status=$4
  local data=$5
  
  echo -n "Testing: $name... "
  
  if [ "$method" = "GET" ]; then
    status=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL$endpoint")
  elif [ "$method" = "POST" ]; then
    status=$(curl -s -o /dev/null -w "%{http_code}" -X POST -H "Content-Type: application/json" -d "$data" "$BASE_URL$endpoint")
  elif [ "$method" = "DELETE" ]; then
    status=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE "$BASE_URL$endpoint")
  fi
  
  if [ "$status" = "$expected_status" ]; then
    echo -e "${GREEN}PASS${NC} (Status: $status)"
    ((PASS++))
  else
    echo -e "${RED}FAIL${NC} (Expected: $expected_status, Got: $status)"
    ((FAIL++))
  fi
}

echo "========================================="
echo "Running API Tests"
echo "========================================="

# Test 1: Get existing user
test_endpoint "Get user 1" "GET" "/users/1" "200"

# Test 2: Get non-existent user
test_endpoint "Get non-existent user" "GET" "/users/999" "404"

# Test 3: Get invalid user ID
test_endpoint "Get invalid user ID" "GET" "/users/abc" "400"

# Test 4: Create user
test_endpoint "Create user" "POST" "/users" "201" '{"name":"Test User","email":"test@example.com"}'

# Test 5: Create user - missing name
test_endpoint "Create user - missing name" "POST" "/users" "400" '{"email":"test@example.com"}'

# Test 6: Cache status
test_endpoint "Get cache status" "GET" "/cache-status" "200"

# Test 7: Clear cache
test_endpoint "Clear cache" "DELETE" "/cache" "200"

# Test 8: Health check
test_endpoint "Health check" "GET" "/health" "200"

# Test 9: Metrics
test_endpoint "Get metrics" "GET" "/metrics" "200"

echo "========================================="
echo "Test Results: ${GREEN}$PASS passed${NC}, ${RED}$FAIL failed${NC}"
echo "========================================="

if [ $FAIL -eq 0 ]; then
  exit 0
else
  exit 1
fi
```

**Run the script:**
```bash
chmod +x run_tests.sh
./run_tests.sh
```

---

## Monitoring During Tests

**Terminal 1: Server logs**
```bash
npm start
```

**Terminal 2: Watch cache status**
```bash
watch -n 1 'curl -s http://localhost:3000/cache-status | jq ".cache"'
```

**Terminal 3: Run tests**
```bash
./run_tests.sh
```

---

## Expected Performance Benchmarks

| Metric | Expected Value |
|--------|----------------|
| Cache Hit Response Time | < 5ms |
| Cache Miss Response Time | ~200ms |
| Cache Hit Rate (steady state) | > 80% |
| Requests per Second (cached) | > 1000 |
| Memory Usage | ~50MB + 1KB per user |
| P95 Response Time | < 10ms (cached) |
| P99 Response Time | < 15ms (cached) |

---

## Troubleshooting

### Issue: Rate limiting not working

**Check:**
- Are you testing from the same IP?
- Wait for rate limit window to reset
- Check rate limit headers

### Issue: Cache not working

**Check:**
- Is TTL expired? (60 seconds)
- Was cache cleared?
- Check `X-Cache-Status` header

### Issue: Slow response times

**Check:**
- Is cache hit rate low?
- Are you testing cache misses?
- Check system resources

---

## Conclusion

This testing guide covers:
- ✅ Manual testing of all endpoints
- ✅ Performance testing
- ✅ Load testing
- ✅ Error scenarios
- ✅ Monitoring and observability

For production deployment, consider adding:
- Unit tests with Jest
- Integration tests with Supertest
- Continuous load testing
- Automated regression tests

