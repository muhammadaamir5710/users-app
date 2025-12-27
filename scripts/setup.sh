#!/bin/bash

# Setup script for User Data API

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}=========================================${NC}"
echo -e "${BLUE}User Data API - Setup${NC}"
echo -e "${BLUE}=========================================${NC}"
echo ""

# Check Node.js version
echo -e "${YELLOW}Checking Node.js version...${NC}"
if ! command -v node &> /dev/null; then
    echo -e "${RED}Error: Node.js is not installed${NC}"
    echo "Please install Node.js 16 or higher from https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    echo -e "${RED}Error: Node.js version must be 16 or higher${NC}"
    echo "Current version: $(node -v)"
    exit 1
fi

echo -e "${GREEN}✓ Node.js version: $(node -v)${NC}"
echo ""

# Check npm
echo -e "${YELLOW}Checking npm...${NC}"
if ! command -v npm &> /dev/null; then
    echo -e "${RED}Error: npm is not installed${NC}"
    exit 1
fi
echo -e "${GREEN}✓ npm version: $(npm -v)${NC}"
echo ""

# Install dependencies
echo -e "${YELLOW}Installing dependencies...${NC}"
if npm install; then
    echo -e "${GREEN}✓ Dependencies installed successfully${NC}"
else
    echo -e "${RED}✗ Failed to install dependencies${NC}"
    exit 1
fi
echo ""

# Build TypeScript
echo -e "${YELLOW}Building TypeScript...${NC}"
if npm run build; then
    echo -e "${GREEN}✓ TypeScript compiled successfully${NC}"
else
    echo -e "${RED}✗ Failed to compile TypeScript${NC}"
    exit 1
fi
echo ""

# Make scripts executable
echo -e "${YELLOW}Making test scripts executable...${NC}"
chmod +x scripts/*.sh
echo -e "${GREEN}✓ Scripts are now executable${NC}"
echo ""

# Display next steps
echo -e "${BLUE}=========================================${NC}"
echo -e "${GREEN}✓ Setup complete!${NC}"
echo -e "${BLUE}=========================================${NC}"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo ""
echo "1. Start the server:"
echo -e "   ${BLUE}npm start${NC}"
echo ""
echo "2. Or start in development mode:"
echo -e "   ${BLUE}npm run dev${NC}"
echo ""
echo "3. Test the API:"
echo -e "   ${BLUE}./scripts/test_api.sh${NC}"
echo ""
echo "4. Test performance:"
echo -e "   ${BLUE}./scripts/test_performance.sh${NC}"
echo ""
echo "5. Test rate limiting:"
echo -e "   ${BLUE}./scripts/test_rate_limit.sh${NC}"
echo ""
echo -e "${YELLOW}Documentation:${NC}"
echo "  - README.md - Main documentation"
echo "  - ARCHITECTURE.md - Architecture details"
echo "  - TESTING.md - Testing guide"
echo "  - PROJECT_SUMMARY.md - Project overview"
echo ""
echo -e "${BLUE}=========================================${NC}"

