# Playwright Project Structure Guide

This guide explains how to organize and structure your Playwright test project for effective WebSocket and API testing.

## 📁 Project Structure Overview

```
apiautomationtest/
├── docs/                           # Documentation files
│   ├── playwright-project-structure.md
│   ├── websocket-event-behavior.md
│   └── message-methods-guide.md
├── helpers/                        # Helper classes and utilities
│   ├── rocketchat-websocket-client.ts
│   └── rocketchat-api-client.ts
├── tests/                          # All test files
│   ├── fixtures/                   # Playwright fixtures for reusable code
│   │   └── websocket-fixtures.ts
│   ├── unit/                       # Unit tests (single component focus)
│   │   ├── connection/
│   │   │   └── websocket-connection.spec.ts
│   │   └── config/
│   │       └── config-validation.spec.ts
│   ├── integration/                # Integration tests (multi-component)
│   │   ├── api-websocket/
│   │   │   ├── api-websocket-integration.spec.ts
│   │   │   └── message-sending-scenarios.spec.ts
│   │   └── dual-user/
│   │       └── dual-user-messaging.spec.ts
│   └── utils/                      # Test utilities and configurations
│       ├── test-config.ts
│       └── event-validators.ts
├── playwright.config.ts            # Playwright configuration
├── package.json                    # Dependencies and scripts
├── tsconfig.json                   # TypeScript configuration
└── .env                           # Environment variables
```

## 🏗️ Key Components Explained

### 1. **Test Organization**

#### **Unit Tests** (`tests/unit/`)
- **Purpose**: Test individual components in isolation
- **Examples**: WebSocket connection, configuration validation
- **Naming**: `component-name.spec.ts`

#### **Integration Tests** (`tests/integration/`)
- **Purpose**: Test interaction between multiple components
- **Examples**: API calls triggering WebSocket events, dual-user messaging
- **Naming**: `feature-name.spec.ts`

### 2. **Fixtures** (`tests/fixtures/`)

Fixtures are Playwright's way of providing reusable setup code across tests.

```typescript
// tests/fixtures/websocket-fixtures.ts
import { test as base } from '@playwright/test';
import { RocketChatWebSocketClient } from '../../helpers/rocketchat-websocket-client';

export interface WebSocketFixtures {
  user1WSClient: RocketChatWebSocketClient;
  user2WSClient: RocketChatWebSocketClient;
  // ... other fixtures
}

export const test = base.extend<WebSocketFixtures>({
  user1WSClient: async ({}, use) => {
    const client = new RocketChatWebSocketClient(defaultTestConfig.url);
    await use(client);
    client.disconnect(); // Automatic cleanup
  },
  // ... other fixture definitions
});
```

**Benefits of Fixtures:**
- Automatic setup and teardown
- Dependency injection for tests
- Eliminates code duplication
- Ensures proper cleanup

### 3. **Helper Classes** (`helpers/`)

#### **WebSocket Client** (`rocketchat-websocket-client.ts`)
```typescript
export class RocketChatWebSocketClient {
  async connect(): Promise<void>
  async login(username: string, password: string): Promise<LoginResult>
  async subscribeToRoomEvents(roomId: string): Promise<string>
  async sendMessageToChannel(roomId: string, message: string): Promise<any>
  getEvents(): WebSocketEvent[]
  clearEvents(): void
  disconnect(): void
}
```

#### **API Client** (`rocketchat-api-client.ts`)
```typescript
export class RocketChatAPIClient {
  async login(username: string, password: string): Promise<LoginResponse>
  async sendMessage(roomId: string, message: string): Promise<SendMessageResponse>
  async sendMessageViaMethodCall(roomId: string, message: string): Promise<any>
  async getRoomId(roomName: string): Promise<string>
  async joinChannel(roomName: string): Promise<ChannelJoinResponse>
}
```

### 4. **Utilities** (`tests/utils/`)

#### **Test Configuration** (`test-config.ts`)
```typescript
export interface TestConfig {
  url: string;
  user1: { username: string; password: string; };
  user2: { username: string; password: string; };
  channelName?: string;
  timeout?: number;
}

export const defaultTestConfig: TestConfig = {
  url: process.env.ROCKETCHAT_URL || 'http://localhost:3000',
  // ... load from environment variables
};
```

#### **Event Validators** (`event-validators.ts`)
```typescript
export class EventValidator {
  addEvent(event: WebSocketEvent): void
  validateEvents(validations: EventValidation[]): boolean
  getEventsByName(eventName: string): WebSocketEvent[]
  clearEvents(): void
}
```

## 📝 File Naming Conventions

### Test Files
- **Unit Tests**: `component-name.spec.ts`
  - Example: `websocket-connection.spec.ts`
- **Integration Tests**: `feature-name.spec.ts`
  - Example: `dual-user-messaging.spec.ts`

### Helper Classes
- **Pattern**: `service-client.ts`
  - Example: `rocketchat-websocket-client.ts`

### Utilities
- **Pattern**: `purpose-name.ts`
  - Example: `test-config.ts`, `event-validators.ts`

### Fixtures
- **Pattern**: `domain-fixtures.ts`
  - Example: `websocket-fixtures.ts`

## 🎯 Writing New Tests

### 1. **Using Fixtures**

```typescript
import { test, expect } from '../fixtures/websocket-fixtures';

test('your test name', async ({ user1WSClient, user2WSClient, testChannelId }) => {
  // Fixtures automatically provide configured clients
  await user1WSClient.connect();
  await user2WSClient.connect();
  
  // Test logic here
  
  // Cleanup is automatic
});
```

### 2. **Test Structure**

```typescript
test.describe('Feature Name', () => {
  test('should do specific thing', async ({ fixtures }) => {
    // 1. Arrange - Set up test data and conditions
    
    // 2. Act - Perform the action being tested
    
    // 3. Assert - Verify the expected outcomes
    
    // 4. Cleanup is handled by fixtures
  });
});
```

### 3. **Adding New Fixtures**

```typescript
// In tests/fixtures/websocket-fixtures.ts
export interface WebSocketFixtures {
  // ... existing fixtures
  newFixture: YourNewType;
}

export const test = base.extend<WebSocketFixtures>({
  // ... existing fixtures
  newFixture: async ({}, use) => {
    const instance = new YourNewType();
    await instance.initialize();
    await use(instance);
    await instance.cleanup();
  },
});
```

## 📦 Dependencies and Scripts

### **package.json Scripts**
```json
{
  "scripts": {
    "test": "npx playwright test --reporter=line",
    "test:unit": "npx playwright test tests/unit/ --reporter=line",
    "test:integration": "npx playwright test tests/integration/ --reporter=line",
    "test:connection": "npx playwright test tests/unit/connection/ --reporter=line",
    "test:message-scenarios": "npx playwright test tests/integration/api-websocket/message-sending-scenarios.spec.ts --reporter=line"
  }
}
```

### **Key Dependencies**
- `@playwright/test`: Testing framework
- `ws`: WebSocket client library
- `axios`: HTTP client for API calls
- `dotenv`: Environment variable management
- `typescript`: TypeScript support

## 🔧 Configuration Files

### **playwright.config.ts**
```typescript
export default defineConfig({
  testDir: './',
  testMatch: ['**/*.spec.ts', '**/*.test.ts'],
  fullyParallel: false,
  workers: 1, // Single worker for WebSocket tests
  use: {
    baseURL: process.env.ROCKETCHAT_URL || 'http://localhost:3000',
  },
});
```

### **tsconfig.json**
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "strict": true,
    "esModuleInterop": true,
    "types": ["node", "@playwright/test"]
  }
}
```

## 🚀 Best Practices

### 1. **Test Organization**
- Group related tests in describe blocks
- Use descriptive test names that explain what's being tested
- Keep tests focused on a single behavior

### 2. **Fixture Usage**
- Always use fixtures for setup/teardown
- Avoid manual resource management
- Share common setup through fixtures

### 3. **Error Handling**
- Use proper expect assertions
- Handle async operations correctly
- Provide meaningful error messages

### 4. **Performance**
- Use single worker for WebSocket tests to avoid conflicts
- Clear events between test scenarios
- Implement proper timeouts

This structure provides a scalable foundation for comprehensive WebSocket and API testing with Playwright.