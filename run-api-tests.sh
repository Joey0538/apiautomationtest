#!/bin/bash

# Rocket.Chat API & WebSocket Test Runner

echo "🚀 Rocket.Chat API & WebSocket Test Suite"
echo "========================================="
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Check if Rocket.Chat is running
echo -e "${BLUE}Checking Rocket.Chat server...${NC}"
curl -s http://localhost:3000/api/info > /dev/null 2>&1
if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Rocket.Chat is not running on localhost:3000${NC}"
    echo "Please start Rocket.Chat server and try again."
    exit 1
else
    echo -e "${GREEN}✅ Rocket.Chat server is running${NC}"
fi

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo -e "${BLUE}Installing dependencies...${NC}"
    npm install
fi

# Install axios if missing
if [ ! -d "node_modules/axios" ]; then
    echo -e "${BLUE}Installing axios...${NC}"
    npm install axios @types/axios
fi

# Run tests based on argument
case "$1" in
    "connection")
        echo -e "\n${BLUE}Testing WebSocket connection...${NC}"
        npm run test:connection
        ;;
    "api")
        echo -e "\n${BLUE}Running API-only tests...${NC}"
        npm run test:api
        ;;
    "websocket")
        echo -e "\n${BLUE}Running WebSocket event validation tests...${NC}"
        npm run test:websocket
        ;;
    "all")
        echo -e "\n${BLUE}Running all tests...${NC}"
        npm test
        ;;
    *)
        echo "Usage: ./run-api-tests.sh [connection|api|websocket|all]"
        echo ""
        echo "Options:"
        echo "  connection - Test basic WebSocket connection"
        echo "  api        - Run API-only automation tests"
        echo "  websocket  - Run WebSocket event validation"
        echo "  all        - Run all test suites"
        echo ""
        echo "Default: Running API tests..."
        npm run test:api
        ;;
esac

echo ""
echo -e "${GREEN}Test execution complete!${NC}"