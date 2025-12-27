#!/bin/bash

# Rate Limiting Test Script
# Tests the rate limiting functionality

BASE_URL="http://localhost:3000"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}=========================================${NC}"
echo -e "${BLUE}Rate Limiting Tests${NC}"
echo -e "${BLUE}=========================================${NC}"
echo ""

# Test 1: Burst Limit
echo -e "${YELLOW}Test 1: Burst Limit (5 requests in 10 seconds)${NC}"
echo "Sending 6 rapid requests..."
echo ""

success=0
limited=0

for i in {1..6}; do
  response=$(curl -s -w "\n%{http_code}" "$BASE_URL/users/1")
  status=$(echo "$response" | tail -n 1)
  
  if [ "$status" = "200" ]; then
    echo -e "Request $i: ${GREEN}✓ Success (200)${NC}"
    ((success++))
  elif [ "$status" = "429" ]; then
    echo -e "Request $i: ${RED}✗ Rate Limited (429)${NC}"
    ((limited++))
  else
    echo -e "Request $i: ${YELLOW}? Unexpected ($status)${NC}"
  fi
done

echo ""
echo "Results:"
echo -e "  Successful: ${GREEN}$success${NC}"
echo -e "  Rate Limited: ${RED}$limited${NC}"
echo ""

if [ $limited -gt 0 ]; then
  echo -e "${GREEN}✓ Burst rate limiting is working!${NC}"
else
  echo -e "${YELLOW}⚠ Burst rate limiting may not be working as expected${NC}"
fi

echo ""
echo "Waiting 12 seconds for burst window to reset..."
sleep 12
echo ""

# Test 2: Per-Minute Limit
echo -e "${YELLOW}Test 2: Per-Minute Limit (10 requests per minute)${NC}"
echo "Sending 12 requests with 1 second delay..."
echo ""

success=0
limited=0

for i in {1..12}; do
  response=$(curl -s -w "\n%{http_code}" "$BASE_URL/users/1")
  status=$(echo "$response" | tail -n 1)
  
  if [ "$status" = "200" ]; then
    echo -e "Request $i: ${GREEN}✓ Success (200)${NC}"
    ((success++))
  elif [ "$status" = "429" ]; then
    echo -e "Request $i: ${RED}✗ Rate Limited (429)${NC}"
    ((limited++))
  else
    echo -e "Request $i: ${YELLOW}? Unexpected ($status)${NC}"
  fi
  
  if [ $i -lt 12 ]; then
    sleep 1
  fi
done

echo ""
echo "Results:"
echo -e "  Successful: ${GREEN}$success${NC}"
echo -e "  Rate Limited: ${RED}$limited${NC}"
echo ""

if [ $limited -gt 0 ]; then
  echo -e "${GREEN}✓ Per-minute rate limiting is working!${NC}"
else
  echo -e "${YELLOW}⚠ Per-minute rate limiting may not be working as expected${NC}"
fi

echo ""

# Test 3: Rate Limit Headers
echo -e "${YELLOW}Test 3: Rate Limit Headers${NC}"
echo "Checking rate limit headers..."
echo ""

response=$(curl -s -i "$BASE_URL/users/1")
echo "Rate Limit Headers:"
echo "$response" | grep -i "X-RateLimit" | while read line; do
  echo -e "  ${BLUE}$line${NC}"
done

echo ""
echo -e "${BLUE}=========================================${NC}"
echo -e "${GREEN}Rate limiting tests complete!${NC}"
echo -e "${BLUE}=========================================${NC}"

