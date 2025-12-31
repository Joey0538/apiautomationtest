# Test Organization Guide: When to Add Code Where

This guide explains when and how to add different types of code to fixtures, unit tests, integration tests, and utilities.

## 🎯 Decision Tree: Where to Add New Code

```
New Code → Ask These Questions:

1. Is it REUSABLE across multiple tests?
   ├── YES → Add to Fixtures or Utils
   └── NO → Add directly in test file

2. Does it TEST A SINGLE COMPONENT?
   ├── YES → Unit Test
   └── NO → Integration Test

3. Is it SETUP/TEARDOWN logic?
   ├── YES → Add to Fixtures
   └── NO → Add to Utils or Test file

4. Is it DATA MANIPULATION/VALIDATION?
   ├── YES → Add to Utils
   └── NO → Add to Test file
```

## 📁 Code Placement Rules

### **Fixtures** (`tests/fixtures/`)
**When to add code here:**
- ✅ Setup and teardown logic used across multiple tests
- ✅ Resource management (connections, authentication)
- ✅ Common test data preparation
- ✅ Automatic cleanup logic

**Examples:**
```typescript
// ADD TO FIXTURES when you need this across multiple tests
export const test = base.extend<WebSocketFixtures>({
  authenticatedUser1: async ({}, use) => {
    const client = new RocketChatWebSocketClient(config.url);
    await client.connect();
    await client.login(config.user1.username, config.user1.password);
    await use(client);
    client.disconnect(); // Automatic cleanup
  }
});
```

### **Unit Tests** (`tests/unit/`)
**When to add code here:**
- ✅ Testing a single class/function in isolation
- ✅ Testing edge cases of specific components
- ✅ Mocking external dependencies

**Examples:**
```typescript
// Unit test for WebSocket client connection logic
test('WebSocket client should handle connection errors', async () => {
  const client = new RocketChatWebSocketClient('ws://invalid-url');
  await expect(client.connect()).rejects.toThrow();
});
```

### **Integration Tests** (`tests/integration/`)
**When to add code here:**
- ✅ Testing interaction between multiple components
- ✅ End-to-end workflows
- ✅ Real network calls and WebSocket events

**Examples:**
```typescript
// Integration test for API → WebSocket event flow
test('API message should trigger WebSocket events', async ({ user1APIClient, user2WSClient }) => {
  await user1APIClient.sendMessage(roomId, message);
  // Verify WebSocket events were triggered
});
```

### **Utils** (`tests/utils/`)
**When to add code here:**
- ✅ Data validation and transformation
- ✅ Common calculations or algorithms
- ✅ Reusable helper functions
- ✅ Configuration management

**Examples:**
```typescript
// ADD TO UTILS when you need these functions in multiple tests
export function validateEventPattern(events: WebSocketEvent[], pattern: EventPattern) {
  // Validation logic
}
```

## 🏗️ Examples: Adding New Test Types

### **Example 1: Adding WebSocket Connection Tests**

**Question**: Should I add WebSocket connection error handling?
**Answer**: Unit test - testing single component in isolation

```typescript
// tests/unit/connection/websocket-error-handling.spec.ts
import { RocketChatWebSocketClient } from '../../../helpers/rocketchat-websocket-client';

test.describe('WebSocket Error Handling', () => {
  test('should handle invalid URL gracefully', async () => {
    const client = new RocketChatWebSocketClient('ws://invalid-url:9999');
    await expect(client.connect()).rejects.toThrow();
  });

  test('should handle authentication failure', async () => {
    const client = new RocketChatWebSocketClient('ws://localhost:3000');
    await client.connect();
    await expect(client.login('invalid', 'invalid')).rejects.toThrow();
  });
});
```

### **Example 2: Adding Message Validation Utils**

**Question**: Need to validate message event structures across multiple tests?
**Answer**: Add to Utils - reusable validation logic

```typescript
// tests/utils/message-validators.ts
export interface MessageEventValidation {
  expectedSender: string;
  expectedContent: string;
  expectedRoom: string;
}

export function validateMessageEvent(event: WebSocketEvent, validation: MessageEventValidation): boolean {
  const message = event.message?.fields?.args?.[0];
  return (
    message?.u?.username === validation.expectedSender &&
    message?.msg === validation.expectedContent &&
    message?.rid === validation.expectedRoom
  );
}

export function validateNotificationEvent(event: WebSocketEvent, expectedTitle: string): boolean {
  const notification = event.message?.fields?.args?.[0];
  return notification?.title?.includes(expectedTitle);
}
```

### **Example 3: Adding Multi-User Setup**

**Question**: Need pre-authenticated users with subscriptions for multiple tests?
**Answer**: Add to Fixtures - common setup with automatic cleanup

```typescript
// tests/fixtures/multi-user-fixtures.ts
export interface MultiUserFixtures extends WebSocketFixtures {
  configuredUserPair: {
    user1: RocketChatWebSocketClient;
    user2: RocketChatWebSocketClient;
    testRoom: string;
  };
}

export const multiUserTest = test.extend<MultiUserFixtures>({
  configuredUserPair: async ({ user1WSClient, user2WSClient, testChannelId }, use) => {
    // Setup both users with all subscriptions
    await user1WSClient.connect();
    await user2WSClient.connect();
    
    await user1WSClient.login(config.user1.username, config.user1.password);
    await user2WSClient.login(config.user2.username, config.user2.password);
    
    await user1WSClient.subscribeToRoomEvents(testChannelId);
    await user1WSClient.subscribeToUserNotifications();
    await user2WSClient.subscribeToUserNotifications();
    
    await use({
      user1: user1WSClient,
      user2: user2WSClient,
      testRoom: testChannelId
    });
    
    // Cleanup is automatic through base fixtures
  }
});
```

### **Example 4: Adding API Integration Tests**

**Question**: Testing if API calls trigger correct WebSocket events?
**Answer**: Integration test - testing interaction between API and WebSocket systems

```typescript
// tests/integration/api-events/api-websocket-events.spec.ts
import { multiUserTest as test, expect } from '../../fixtures/multi-user-fixtures';
import { validateMessageEvent } from '../../utils/message-validators';

test.describe('API to WebSocket Event Integration', () => {
  test('REST API message triggers WebSocket events', async ({ configuredUserPair, user1APIClient }) => {
    const { user1, user2, testRoom } = configuredUserPair;
    
    user2.clearEvents();
    
    const message = `API test - ${Date.now()}`;
    await user1APIClient.sendMessage(testRoom, message);
    
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const events = user2.getEvents();
    expect(events.length).toBeGreaterThan(0);
    
    const messageEvent = events.find(e => validateMessageEvent(e, {
      expectedSender: config.user1.username,
      expectedContent: message,
      expectedRoom: testRoom
    }));
    expect(messageEvent).toBeDefined();
  });
});
```

## 🧩 Avoiding Code Duplication: Scenario Framework

Now let me show you how to handle multiple test scenarios efficiently:

### **Scenario Framework Design**

```typescript
// tests/utils/test-scenarios.ts
export interface TestScenario {
  name: string;
  user1Action: () => Promise<void>;
  user2Setup: 'viewing' | 'not-viewing';
  expectedEvents: {
    user2EventCount: number;
    hasNotification: boolean;
  };
}

export class ScenarioRunner {
  constructor(
    private user1Client: RocketChatWebSocketClient,
    private user2Client: RocketChatWebSocketClient,
    private user1API: RocketChatAPIClient,
    private roomId: string
  ) {}

  async runScenario(scenario: TestScenario): Promise<WebSocketEvent[]> {
    // Setup user2 based on scenario
    if (scenario.user2Setup === 'viewing') {
      await this.user2Client.subscribeToRoomEvents(this.roomId);
    }
    await this.user2Client.subscribeToUserNotifications();

    // Clear events
    this.user2Client.clearEvents();

    // Execute user1 action
    await scenario.user1Action();

    // Wait for events
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Return events for validation
    return this.user2Client.getEvents();
  }
}
```

### **Message Type Definitions**

```typescript
// tests/utils/message-types.ts
export interface MessageAction {
  type: 'simple' | 'mention' | 'attachment' | 'reaction';
  content: string;
  targetUser?: string; // for mentions
  attachmentType?: 'image' | 'file'; // for attachments
}

export class MessageSender {
  constructor(
    private wsClient: RocketChatWebSocketClient,
    private apiClient: RocketChatAPIClient,
    private roomId: string
  ) {}

  async sendMessage(action: MessageAction, method: 'websocket' | 'api' = 'api'): Promise<void> {
    switch (action.type) {
      case 'simple':
        return this.sendSimpleMessage(action.content, method);
      case 'mention':
        return this.sendMentionMessage(action.content, action.targetUser!, method);
      case 'attachment':
        return this.sendAttachmentMessage(action.content, action.attachmentType!, method);
      case 'reaction':
        return this.sendReactionMessage(action.content, method);
    }
  }

  private async sendSimpleMessage(content: string, method: 'websocket' | 'api'): Promise<void> {
    if (method === 'websocket') {
      await this.wsClient.sendMessageToChannel(this.roomId, content);
    } else {
      await this.apiClient.sendMessage(this.roomId, content);
    }
  }

  private async sendMentionMessage(content: string, targetUser: string, method: 'websocket' | 'api'): Promise<void> {
    const mentionMessage = `@${targetUser} ${content}`;
    return this.sendSimpleMessage(mentionMessage, method);
  }

  private async sendAttachmentMessage(content: string, attachmentType: 'image' | 'file', method: 'websocket' | 'api'): Promise<void> {
    // This would be implemented based on your attachment API
    const attachmentMessage = `${content} [${attachmentType} attachment]`;
    return this.sendSimpleMessage(attachmentMessage, method);
  }

  private async sendReactionMessage(content: string, method: 'websocket' | 'api'): Promise<void> {
    // Implementation for reactions/emojis
    const reactionMessage = `${content} 😊`;
    return this.sendSimpleMessage(reactionMessage, method);
  }
}
```

## 📊 Complete Example: Multi-Scenario Test Suite

```typescript
// tests/integration/message-scenarios/comprehensive-scenarios.spec.ts
import { multiUserTest as test, expect } from '../../fixtures/multi-user-fixtures';
import { ScenarioRunner, TestScenario } from '../../utils/test-scenarios';
import { MessageSender, MessageAction } from '../../utils/message-types';
import { validateEventCounts, validateNotificationEvent } from '../../utils/message-validators';

test.describe('Comprehensive Message Scenarios', () => {
  let scenarioRunner: ScenarioRunner;
  let messageSender: MessageSender;

  test.beforeEach(async ({ configuredUserPair, user1APIClient }) => {
    const { user1, user2, testRoom } = configuredUserPair;
    
    scenarioRunner = new ScenarioRunner(user1, user2, user1APIClient, testRoom);
    messageSender = new MessageSender(user1, user1APIClient, testRoom);
  });

  // Define all your scenarios as data
  const messageScenarios: Array<{
    messageAction: MessageAction;
    user2State: 'viewing' | 'not-viewing';
  }> = [
    { messageAction: { type: 'simple', content: 'Hello world' }, user2State: 'not-viewing' },
    { messageAction: { type: 'simple', content: 'Hello world' }, user2State: 'viewing' },
    { messageAction: { type: 'mention', content: 'How are you?', targetUser: 'user2' }, user2State: 'not-viewing' },
    { messageAction: { type: 'mention', content: 'How are you?', targetUser: 'user2' }, user2State: 'viewing' },
    { messageAction: { type: 'attachment', content: 'Check this out', attachmentType: 'image' }, user2State: 'not-viewing' },
    { messageAction: { type: 'attachment', content: 'Check this out', attachmentType: 'image' }, user2State: 'viewing' },
  ];

  // Generate tests for each scenario
  messageScenarios.forEach(({ messageAction, user2State }) => {
    test(`${messageAction.type} message - user2 ${user2State} room`, async () => {
      const scenario: TestScenario = {
        name: `${messageAction.type}-${user2State}`,
        user1Action: () => messageSender.sendMessage(messageAction),
        user2Setup: user2State,
        expectedEvents: {
          user2EventCount: user2State === 'viewing' ? 2 : 3,
          hasNotification: user2State === 'not-viewing'
        }
      };

      const events = await scenarioRunner.runScenario(scenario);

      // Validate event counts
      expect(events.length).toBe(scenario.expectedEvents.user2EventCount);

      // Validate notification presence
      const hasNotification = events.some(e => validateNotificationEvent(e, 'notification'));
      expect(hasNotification).toBe(scenario.expectedEvents.hasNotification);

      console.log(`✅ ${scenario.name}: ${events.length} events, notification: ${hasNotification}`);
    });
  });

  // Specific tests for special cases
  test('mention message should have different notification content', async ({ configuredUserPair }) => {
    const { user2 } = configuredUserPair;

    const scenario: TestScenario = {
      name: 'mention-notification-content',
      user1Action: () => messageSender.sendMessage({ 
        type: 'mention', 
        content: 'Important message', 
        targetUser: config.user2.username 
      }),
      user2Setup: 'not-viewing',
      expectedEvents: { user2EventCount: 3, hasNotification: true }
    };

    const events = await scenarioRunner.runScenario(scenario);

    const notificationEvent = events.find(e => e.message?.fields?.eventName?.includes('notification'));
    expect(notificationEvent).toBeDefined();
    
    const notificationContent = notificationEvent?.message?.fields?.args?.[0];
    expect(notificationContent?.text).toContain('@' + config.user2.username);

    console.log(`✅ Mention notification validated: ${notificationContent?.text}`);
  });
});
```

## 🚀 Benefits of This Approach

### **1. Reusable Components**
- `ScenarioRunner`: Handles setup/teardown for any scenario
- `MessageSender`: Abstracts different message types
- Validators: Reusable validation logic

### **2. Data-Driven Tests**
- Easy to add new scenarios by adding to the array
- Clear separation between test logic and test data
- Less code duplication

### **3. Maintainable Structure**
- Changes to scenario logic happen in one place
- New message types are easy to add
- Fixtures handle all the setup/teardown

### **4. Clear Test Organization**
```
Each test file has ONE responsibility:
├── Unit tests: Test individual components
├── Integration tests: Test component interactions  
├── Fixtures: Provide reusable setup/teardown
└── Utils: Provide reusable validation/helpers
```

This approach scales well as you add more message types, user states, and validation requirements while keeping your code clean and maintainable!

## 🔧 Common Issues and Solutions

### **TypeScript Errors**

#### **Private Property Access Error**
**Problem**: `Property 'clientName' is private and only accessible within class 'ClassName'`

**Solution**: Add public methods to the class instead of accessing private properties directly:

```typescript
// ❌ INCORRECT - Accessing private property
await scenarioRunner.user2Client.subscribeToRoomEvents(roomId);

// ✅ CORRECT - Use public method
await scenarioRunner.subscribeUser2ToRoom();
```

**Implementation Pattern**:
```typescript
export class ScenarioRunner {
  constructor(
    private user1Client: RocketChatWebSocketClient,  // Private
    private user2Client: RocketChatWebSocketClient   // Private
  ) {}

  // Public methods for controlled access
  async subscribeUser2ToRoom(): Promise<void> {
    await this.user2Client.subscribeToRoomEvents(this.roomId);
  }

  clearUser2Events(): void {
    this.user2Client.clearEvents();
  }
}
```

#### **Property Does Not Exist Errors**
**Problem**: `Property 'success' does not exist on type 'LoginResult'`

**Solution**: Check the actual interface definition and use the correct properties:

```typescript
// ❌ INCORRECT - LoginResult doesn't have .success
expect(loginResult.success).toBe(true);

// ✅ CORRECT - LoginResult has .id and .token
expect(loginResult.id).toBeDefined();
expect(loginResult.token).toBeDefined();
```

### **Best Practices for Error-Free Code**

1. **Use TypeScript strictly** - Don't use `any` types
2. **Check interface definitions** before using properties
3. **Provide public methods** instead of exposing private properties
4. **Use meaningful error messages** in your tests
5. **Document expected behavior** in comments