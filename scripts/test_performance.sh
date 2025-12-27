#!/bin/bash

# Performance Testing Script
# Tests cache performance and response times

BASE_URL="http://localhost:3000"

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}=========================================${NC}"
echo -e "${BLUE}Performance Testing${NC}"
echo -e "${BLUE}=========================================${NC}"
echo ""

# Test 1: Cache Miss Performance
echo -e "${YELLOW}Test 1: Cache Miss Performance${NC}"
echo "Clearing cache..."
curl -s -X DELETE "$BASE_URL/cache" > /dev/null

echo "Making first request (cache miss)..."
time_miss=$(curl -w "%{time_total}" -o /dev/null -s "$BASE_URL/users/1")
echo -e "Cache Miss Time: ${GREEN}${time_miss}s${NC}"
echo ""

# Test 2: Cache Hit Performance
echo -e "${YELLOW}Test 2: Cache Hit Performance${NC}"
echo "Making 10 requests (cache hits)..."
total=0
for i in {1..10}; do
  time=$(curl -w "%{time_total}" -o /dev/null -s "$BASE_URL/users/1")
  echo "  Request $i: ${time}s"
  total=$(echo "$total + $time" | bc)
done
avg=$(echo "scale=4; $total / 10" | bc)
echo -e "Average Cache Hit Time: ${GREEN}${avg}s${NC}"
echo ""

# Test 3: Cache Effectiveness
echo -e "${YELLOW}Test 3: Cache Effectiveness${NC}"
echo "Clearing cache..."
curl -s -X DELETE "$BASE_URL/cache" > /dev/null

echo "Making 100 requests to 3 different users..."
for i in {1..100}; do
  USER_ID=$((1 + RANDOM % 3))
  curl -s "$BASE_URL/users/$USER_ID" > /dev/null
done

echo "Checking cache statistics..."
cache_stats=$(curl -s "$BASE_URL/cache-status" | grep -o '"hitRate":"[^"]*"' | cut -d'"' -f4)
echo -e "Cache Hit Rate: ${GREEN}${cache_stats}${NC}"
echo ""

# Test 4: Concurrent Requests
echo -e "${YELLOW}Test 4: Concurrent Request Handling${NC}"
echo "Clearing cache..."
curl -s -X DELETE "$BASE_URL/cache" > /dev/null

echo "Sending 10 concurrent requests for the same user..."
start=$(date +%s.%N)
for i in {1..10}; do
  curl -s "$BASE_URL/users/1" > /dev/null &
done
wait
end=$(date +%s.%N)
duration=$(echo "$end - $start" | bc)
echo -e "Total time for 10 concurrent requests: ${GREEN}${duration}s${NC}"
echo "Expected: ~0.2s (queue deduplication working)"
echo ""

# Test 5: Response Time Percentiles
echo -e "${YELLOW}Test 5: Response Time Analysis${NC}"
metrics=$(curl -s "$BASE_URL/cache-status")
p50=$(echo "$metrics" | grep -o '"p50":"[^"]*"' | cut -d'"' -f4)
p95=$(echo "$metrics" | grep -o '"p95":"[^"]*"' | cut -d'"' -f4)
p99=$(echo "$metrics" | grep -o '"p99":"[^"]*"' | cut -d'"' -f4)
avg=$(echo "$metrics" | grep -o '"averageResponseTime":"[^"]*"' | cut -d'"' -f4)

echo "Response Time Percentiles:"
echo -e "  Average: ${GREEN}${avg}${NC}"
echo -e "  P50 (median): ${GREEN}${p50}${NC}"
echo -e "  P95: ${GREEN}${p95}${NC}"
echo -e "  P99: ${GREEN}${p99}${NC}"
echo ""

echo -e "${BLUE}=========================================${NC}"
echo -e "${GREEN}Performance testing complete!${NC}"
echo -e "${BLUE}=========================================${NC}"

