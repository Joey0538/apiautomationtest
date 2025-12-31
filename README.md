# Rocket.Chat WebSocket API Automation Tests

A comprehensive test suite for Rocket.Chat WebSocket events and API interactions using Playwright.

## Project Structure

```
tests/
├── fixtures/
│   └── websocket-fixtures.ts    # Playwright fixtures for reusable WebSocket clients
├── unit/
│   └── connection/
│       └── websocket-connection.spec.ts  # Basic WebSocket connection tests
├── integration/
│   ├── api-websocket/
│   │   ├── simple-api-websocket.spec.ts       # Simple API + WebSocket tests
│   │   ├── api-websocket-integration.spec.ts  # API + WebSocket integration tests
│   │   └── message-sending-scenarios.spec.ts  # Comprehensive message scenarios
│   └── dual-user/
│       └── dual-user-messaging.spec.ts       # Multi-user WebSocket messaging tests
└── utils/
    ├── test-config.ts          # Centralized test configuration
    └── event-validators.ts     # WebSocket event validation utilities

docs/
├── playwright-project-structure.md  # How to organize Playwright test projects
├── websocket-event-behavior.md      # WebSocket event patterns and user viewing states
├── message-methods-guide.md         # Message sending methods and their WebSocket events
├── test-organization-guide.md       # When to add code to fixtures/unit/integration + examples
└── websocket-troubleshooting.md     # Common WebSocket issues and fixes
```

## Features

- **Playwright Fixtures**: Reusable WebSocket and API client setup
- **Event Validation**: Comprehensive WebSocket event tracking and validation
- **Multi-user Testing**: Dual-user messaging and presence event tests
- **Centralized Configuration**: Environment-based test configuration
- **Organized Structure**: Clear separation between unit and integration tests

## Environment Variables

Create a `.env` file with:

```env
ROCKETCHAT_URL=http://localhost:3000
USER1_USERNAME=ashwinit
USER1_PASSWORD=1234
USER2_USERNAME=jspalle
USER2_PASSWORD=1234
TEST_CHANNEL_NAME=test
TEST_TIMEOUT=30000
```

## Available Scripts

```bash
# Run all tests
npm test

# Run specific test categories
npm run test:unit              # Unit tests only
npm run test:integration       # Integration tests only

# Run specific test suites
npm run test:connection        # WebSocket connection tests
npm run test:disconnect        # WebSocket disconnect behavior tests
npm run test:dual-user         # Dual-user messaging tests
npm run test:api-websocket     # API + WebSocket integration tests
npm run test:simple-api        # Simple API + WebSocket tests (recommended for debugging)
npm run test:message-scenarios # Comprehensive message sending scenarios
npm run test:comprehensive     # Advanced reusable scenario framework demo

# Debug options
npm run test:headed            # Run tests with browser UI
npm run test:debug             # Run tests in debug mode

# Utilities
npm run typecheck              # TypeScript type checking
npm run purge                  # Clean up compiled JS files
```

## Test Organization

### Unit Tests
- **Connection Tests**: Basic WebSocket connectivity and authentication
- **Event Tests**: Individual WebSocket event validation

### Integration Tests
- **API-WebSocket Integration**: Tests combining REST API calls with WebSocket event validation
- **Dual-User Messaging**: Multi-user scenarios testing real-time messaging between users
- **Message Sending Scenarios**: Comprehensive analysis of WebSocket events for different message sending methods and user viewing states

### Fixtures
- **websocket-fixtures.ts**: Provides ready-to-use WebSocket and API clients for all tests
- **Automatic cleanup**: All connections are automatically closed after tests

### Utilities
- **test-config.ts**: Centralized configuration management
- **event-validators.ts**: WebSocket event validation and filtering utilities

## Key Benefits

1. **Reusable Components**: Fixtures eliminate duplicate client setup code
2. **Event Validation**: Comprehensive tracking and validation of WebSocket events
3. **Clean Organization**: Clear separation of concerns with organized directory structure
4. **Type Safety**: Full TypeScript support with proper typing
5. **Scalable**: Easy to add new test cases using existing fixtures and utilities

## WebSocket Event Analysis Features

### Message Sending Scenarios (`test:message-scenarios`)

The comprehensive message sending test suite analyzes WebSocket event patterns for:

1. **WebSocket vs API Messaging**:
   - Direct WebSocket `sendMessage` method calls
   - REST API `/chat.sendMessage` endpoint
   - Meteor method call `/method.call/sendMessage`

2. **User Viewing States**:
   - **User Not Viewing Room**: Receives `rooms-changed` + `notification` + `subscriptions-changed` events
   - **User Viewing Room**: Receives `rooms-changed` + `subscriptions-changed` events (notification suppressed)

3. **Subscription Patterns**:
   - **Room Subscription**: 4 sub + 4 read events when user starts viewing channel
   - **Room Unsubscription**: 4 nosub + 4 read events when user stops viewing channel
   - **User Notifications**: 5 different user-specific subscriptions

4. **Event Types Monitored**:
   - `stream-room-messages`: Real-time room message events
   - `stream-notify-user`: User-specific notifications
   - `stream-notify-logged`: Global notifications
   - DDP protocol events: `changed`, `added`, `removed`, `ready`, `nosub`

5. **API vs WebSocket Event Triggering**:
   - Tests whether Meteor API calls trigger WebSocket events through changestream watchers
   - Compares event patterns between different message sending methods
   - Validates that API calls properly propagate to WebSocket subscribers

### Expected Event Patterns

Based on Rocket.Chat's DDP protocol implementation:

```
User Starts Viewing Room:
├── 4 subscription events (sub)
├── 4 read confirmation events  
└── Real-time event stream begins

User Receives Message (Not Viewing):
├── rooms-changed event
├── notification event (with title, text, payload)
└── subscriptions-changed event

User Receives Message (Viewing):
├── rooms-changed event
├── subscriptions-changed event
└── notification event SUPPRESSED
```

This test suite provides comprehensive insights into Rocket.Chat's WebSocket behavior and helps validate the integration between API calls and real-time event propagation.

## 📚 Documentation

### **Comprehensive Guides Available:**

1. **[Playwright Project Structure Guide](docs/playwright-project-structure.md)**
   - How to organize Playwright test projects
   - File naming conventions and best practices
   - Using fixtures and utilities effectively
   - Perfect for newcomers to Playwright

2. **[WebSocket Event Behavior Analysis](docs/websocket-event-behavior.md)**
   - Observed WebSocket event patterns
   - User viewing vs not viewing room behavior
   - Detailed event structures and timing
   - Subscription patterns (4 sub + 4 ready events)

3. **[Message Methods Guide](docs/message-methods-guide.md)**
   - WebSocket Direct vs REST API vs Meteor Method calls
   - Event triggering patterns for each method
   - Performance and reliability comparisons
   - When to use each message sending method

4. **[Test Organization Guide](docs/test-organization-guide.md)**
   - When to add code to fixtures vs unit vs integration tests
   - How to create reusable test scenarios without code duplication
   - Examples for different message types (simple, mentions, attachments)
   - Building scalable test suites with utilities and frameworks

### **Getting Started for Playwright Newcomers:**

1. Read the [Playwright Project Structure Guide](docs/playwright-project-structure.md) to understand how the project is organized
2. Run `npm run test:simple-api` to see basic WebSocket and API functionality
3. Review the [WebSocket Event Behavior Analysis](docs/websocket-event-behavior.md) to understand expected event patterns
4. Use `npm run test:message-scenarios` to see comprehensive event analysis
5. Try `npm run test:comprehensive` to see the reusable scenario framework in action

### **Key Findings Documented:**

- **User Viewing Room**: 2 events (rooms-changed + subscriptions-changed, notification suppressed)
- **User Not Viewing**: 3 events (rooms-changed + notification + subscriptions-changed) 
- **Room Subscription**: ~8 events (4 sub + 4 ready confirmations)
- **API → WebSocket**: REST API calls DO trigger WebSocket events via changestream watchers
- **Method Comparison**: All message methods trigger identical WebSocket events with different timing