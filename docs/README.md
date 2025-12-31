# Rocket.Chat API & WebSocket Test Suite (TypeScript)

This project contains TypeScript-based Playwright tests to verify WebSocket event behavior in Rocket.Chat when one user sends a message and both users (sender and receiver) get WebSocket events.

## Prerequisites

1. **Node.js**: Version 16.x or higher
2. **Rocket.Chat Server**: Ensure Rocket.Chat is running on `localhost:3000`
3. **Test Users**: Create the following test users in your Rocket.Chat instance:
   - Username: `ashwinit`, Password: `1234`
   - Username: `jspalle`, Password: `1234`
4. **Test Channel**: Ensure both users are members of a channel named `test`

## Setup

1. Navigate to the test directory:
   ```bash
   cd /home/ashu/Desktop/apiautomationtest
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Install Playwright browsers:
   ```bash
   npx playwright install
   ```

4. Configure environment variables:
   - Copy `.env.example` to `.env` (if needed)
   - Update the `.env` file with your test configuration

## Environment Variables

The test suite uses the following environment variables from `.env`:

```env
# Rocket.Chat Server Configuration
ROCKETCHAT_URL=http://localhost:3000

# Test User 1 (ashwinit)
USER1_USERNAME=ashwinit
USER1_PASSWORD=1234

# Test User 2 (jspalle)
USER2_USERNAME=jspalle
USER2_PASSWORD=1234

# Test Channel
TEST_CHANNEL_NAME=test

# Test Settings
TEST_TIMEOUT=30000
HEADLESS_MODE=false
```

## Project Structure

```
apiautomationtest/
├── .env                              # Environment variables (not in git)
├── .gitignore                        # Git ignore file
├── tsconfig.json                     # TypeScript configuration
├── playwright.config.ts              # Playwright configuration
├── package.json                      # Project dependencies
├── rocketchat-websocket-client.ts   # WebSocket client implementation
├── websocket-dual-user.spec.ts      # Main Playwright test suite
├── test-websocket-connection.ts     # Standalone connection test
└── README.md                         # This file
```

## Test Files

- **`rocketchat-websocket-client.ts`** - TypeScript WebSocket client that mimics Rocket.Chat's DDP/SockJS connection
- **`websocket-dual-user.spec.ts`** - Main Playwright test suite for dual user WebSocket events
- **`test-websocket-connection.ts`** - Standalone test to verify WebSocket connection
- **`playwright.config.ts`** - Playwright configuration with TypeScript support

## Available Scripts

```bash
# Run all Playwright tests
npm test

# Run API-only tests (no browser UI)
npm run test:api

# Run WebSocket event validation tests
npm run test:websocket

# Run tests with UI mode
npm run test:ui

# Run tests in headed mode (visible browser)
npm run test:headed

# Run tests in debug mode
npm run test:debug

# Test WebSocket connection only
npm run test:connection

# Build TypeScript files
npm run build

# Type check without building
npm run typecheck
```

## Running Tests

### Option 1: Test WebSocket Connection First
```bash
npm run test:connection
```

This standalone test verifies:
- WebSocket connection to both users
- User authentication for both accounts
- Subscription to user notifications
- Basic event reception
- Connection status reporting

### Option 2: Run Full Playwright Test Suite
```bash
npm test
```

The test suite includes:
1. **Dual user WebSocket event test** - Main test scenario
2. **WebSocket URL generation test** - Verifies SockJS URL patterns
3. **Environment variables test** - Validates configuration

## Test Scenarios

The main test (`websocket-dual-user.spec.ts`) simulates:

1. **Two WebSocket clients** connecting as different users (loaded from `.env`)
2. **Both users authenticate** and subscribe to their notification streams
3. **User1** navigates to the test channel in the browser
4. **User2** navigates to a different channel (`#general`) in the browser
5. **User1 sends a message** in the test channel via the browser interface
6. **Both users receive WebSocket events** including:
   - `rooms-changed` events
   - `notification` events  
   - `subscriptions-changed` events

## Expected WebSocket Events

When user1 sends a message, user2 should receive events similar to:

### Event 1: rooms-changed
```json
{
  "msg": "changed",
  "collection": "stream-notify-user", 
  "id": "id",
  "fields": {
    "eventName": "uvhXcpph9yAP58ocK/rooms-changed",
    "args": ["updated", {...}]
  }
}
```

### Event 2: notification
```json
{
  "msg": "changed",
  "collection": "stream-notify-user",
  "id": "id", 
  "fields": {
    "eventName": "uvhXcpph9yAP58ocK/notification",
    "args": [{
      "title": "#test",
      "text": "ashwinit: hi",
      "payload": {...}
    }]
  }
}
```

### Event 3: subscriptions-changed
```json
{
  "msg": "changed",
  "collection": "stream-notify-user",
  "id": "id",
  "fields": {
    "eventName": "uvhXcpph9yAP58ocK/subscriptions-changed", 
    "args": ["updated", {...}]
  }
}
```

## TypeScript Features

The project uses TypeScript for:
- **Type Safety**: All WebSocket messages and events are typed
- **Better IDE Support**: IntelliSense and auto-completion
- **Compile-time Error Checking**: Catch errors before runtime
- **Interface Definitions**: Clear contracts for data structures

Key TypeScript interfaces:
```typescript
interface TestUser {
  username: string;
  password: string;
}

interface WebSocketEvent {
  timestamp: Date;
  message: any;
  eventName?: string;
  args?: any[];
}

interface DDPMessage {
  msg: string;
  id?: string;
  // ... other fields
}
```

## WebSocket Connection Details

The test uses SockJS-style WebSocket URLs that match Rocket.Chat's connection pattern:

- Pattern: `ws://localhost:3000/sockjs/{session}/{server}/websocket`
- Example User1: `ws://localhost:3000/sockjs/043/ps4t3pxu/websocket`
- Example User2: `ws://localhost:3000/sockjs/855/0ivq4l1m/websocket`

The connection follows Meteor's DDP (Distributed Data Protocol) over SockJS transport.

## Architecture

```
┌─────────────────┐    ┌─────────────────┐
│   User1 Client  │    │   User2 Client  │
│   (from .env)   │    │   (from .env)  │
└─────────┬───────┘    └─────────┬───────┘
          │                      │
          │ WebSocket/DDP        │ WebSocket/DDP
          │                      │
┌─────────▼──────────────────────▼───────┐
│         Rocket.Chat Server             │
│         (ROCKETCHAT_URL from .env)     │
│                                        │
│  ┌──────────────┐ ┌─────────────────┐  │
│  │   Browser    │ │   Browser       │  │
│  │   User1      │ │   User2         │  │
│  │   (#test)    │ │   (#general)    │  │
│  └──────────────┘ └─────────────────┘  │
└────────────────────────────────────────┘
```

## Troubleshooting

1. **TypeScript Errors**: Run `npm run typecheck` to identify type issues
2. **Connection Failed**: Ensure Rocket.Chat is running on the URL specified in `.env`
3. **Authentication Failed**: Verify test users exist with credentials in `.env`
4. **No Events Received**: Check that both users are members of the channel in `.env`
5. **Browser Automation Issues**: Set `HEADLESS_MODE=false` in `.env` to see browser
6. **Module Not Found**: Run `npm install` to ensure all dependencies are installed

## Development

### Type Checking
```bash
npm run typecheck
```

### Building TypeScript
```bash
npm run build
```

### Running in Debug Mode
```bash
npm run test:debug
```

This will open Playwright Inspector for step-by-step debugging.

## CI/CD Integration

For CI/CD pipelines, set these environment variables:
```bash
export CI=true
export HEADLESS_MODE=true
```

Then run:
```bash
npm install
npx playwright install --with-deps
npm test
```

## License

ISC