import { test, expect } from '../../fixtures/websocket-fixtures';
import { defaultTestConfig } from '../../utils/test-config';

/**
 * Simple API & WebSocket Integration Tests
 */
test.describe('Simple API & WebSocket Integration', () => {

  test('Setup: Authenticate via API and establish WebSocket connections', async ({ 
    user1WSClient, 
    user2WSClient, 
    user1APIClient 
  }) => {
    // Test API authentication
    await user1APIClient.login(
      defaultTestConfig.user1.username, 
      defaultTestConfig.user1.password
    );

    // Test WebSocket connections and authentication
    await user1WSClient.connect();
    await user2WSClient.connect();

    await user1WSClient.login(
      defaultTestConfig.user1.username, 
      defaultTestConfig.user1.password
    );
    await user2WSClient.login(
      defaultTestConfig.user2.username, 
      defaultTestConfig.user2.password
    );

    // Validate connections and authentication
    expect(user1WSClient.getConnectionStatus().isConnected).toBe(true);
    expect(user1WSClient.getConnectionStatus().isAuthenticated).toBe(true);
    expect(user2WSClient.getConnectionStatus().isConnected).toBe(true);
    expect(user2WSClient.getConnectionStatus().isAuthenticated).toBe(true);
  });

  test('Send message via WebSocket', async ({ 
    user1WSClient, 
    testChannelId 
  }) => {
    // Connect and authenticate
    await user1WSClient.connect();
    await user1WSClient.login(
      defaultTestConfig.user1.username, 
      defaultTestConfig.user1.password
    );

    // Subscribe to room events
    await user1WSClient.subscribeToRoomEvents(testChannelId);
    
    // Clear any existing events
    user1WSClient.clearEvents();

    // Send a test message
    const testMessage = `WebSocket test message - ${Date.now()}`;
    await user1WSClient.sendMessageToChannel(testChannelId, testMessage);

    // Wait for events
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Validate events were received
    const events = user1WSClient.getEvents();
    expect(events.length).toBeGreaterThan(0);
  });

  test('Send message via REST API', async ({ 
    user1APIClient, 
    testChannelId 
  }) => {
    // Send message via REST API
    const testMessage = `REST API test message - ${Date.now()}`;
    const response = await user1APIClient.sendMessage(testChannelId, testMessage);

    // Validate successful response
    expect(response.success).toBe(true);
    expect(response.message.msg).toBe(testMessage);
    expect(response.message.rid).toBe(testChannelId);
  });

  test('API call triggers WebSocket events for other users', async ({ 
    user1WSClient, 
    user2WSClient, 
    user1APIClient, 
    testChannelId 
  }) => {
    // Setup WebSocket connections
    await user1WSClient.connect();
    await user2WSClient.connect();
    
    await user1WSClient.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
    await user2WSClient.login(defaultTestConfig.user2.username, defaultTestConfig.user2.password);

    // User2 subscribes to notifications (not viewing room)
    await user2WSClient.subscribeToUserNotifications();

    // Clear events
    user2WSClient.clearEvents();

    // User1 sends message via API
    const testMessage = `API triggers WebSocket - ${Date.now()}`;
    await user1APIClient.sendMessage(testChannelId, testMessage);
    
    // Wait for WebSocket events to be triggered
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Validate that user2 received WebSocket events from API call
    const user2Events = user2WSClient.getEvents();
    expect(user2Events.length).toBeGreaterThan(0);
  });
});