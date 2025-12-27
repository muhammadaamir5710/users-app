#!/bin/bash

# User Data API Test Script
# This script tests all endpoints of the API

BASE_URL="http://localhost:3000"
PASS=0
FAIL=0

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}=========================================${NC}"
echo -e "${BLUE}User Data API - Test Suite${NC}"
echo -e "${BLUE}=========================================${NC}"
echo ""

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
    echo -e "${GREEN}✓ PASS${NC} (Status: $status)"
    ((PASS++))
  else
    echo -e "${RED}✗ FAIL${NC} (Expected: $expected_status, Got: $status)"
    ((FAIL++))
  fi
}

# Check if server is running
echo -e "${YELLOW}Checking if server is running...${NC}"
if ! curl -s "$BASE_URL/health" > /dev/null 2>&1; then
  echo -e "${RED}Error: Server is not running at $BASE_URL${NC}"
  echo "Please start the server with: npm start"
  exit 1
fi
echo -e "${GREEN}✓ Server is running${NC}"
echo ""

# Run tests
echo -e "${BLUE}Running API Tests...${NC}"
echo ""

# Test 1: Health check
test_endpoint "Health check" "GET" "/health" "200"

# Test 2: API info
test_endpoint "API info" "GET" "/" "200"

# Test 3: Get existing user
test_endpoint "Get user 1" "GET" "/users/1" "200"

# Test 4: Get another user
test_endpoint "Get user 2" "GET" "/users/2" "200"

# Test 5: Get non-existent user
test_endpoint "Get non-existent user" "GET" "/users/999" "404"

# Test 6: Get invalid user ID
test_endpoint "Get invalid user ID" "GET" "/users/abc" "400"

# Test 7: Create user
test_endpoint "Create user" "POST" "/users" "201" '{"name":"Test User","email":"test@example.com"}'

# Test 8: Create user - missing name
test_endpoint "Create user (missing name)" "POST" "/users" "400" '{"email":"test@example.com"}'

# Test 9: Create user - invalid email
test_endpoint "Create user (invalid email)" "POST" "/users" "400" '{"name":"Test","email":"invalid"}'

# Test 10: Cache status
test_endpoint "Get cache status" "GET" "/cache-status" "200"

# Test 11: Metrics
test_endpoint "Get metrics" "GET" "/metrics" "200"

# Test 12: Clear cache
test_endpoint "Clear cache" "DELETE" "/cache" "200"

# Test 13: 404 route
test_endpoint "404 route" "GET" "/nonexistent" "404"

echo ""
echo -e "${BLUE}=========================================${NC}"
if [ $FAIL -eq 0 ]; then
  echo -e "${GREEN}✓ All tests passed! ($PASS/$((PASS+FAIL)))${NC}"
  echo -e "${BLUE}=========================================${NC}"
  exit 0
else
  echo -e "${RED}✗ Some tests failed${NC}"
  echo -e "Passed: ${GREEN}$PASS${NC}"
  echo -e "Failed: ${RED}$FAIL${NC}"
  echo -e "${BLUE}=========================================${NC}"
  exit 1
fi

