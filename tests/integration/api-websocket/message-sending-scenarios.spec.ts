import { test, expect } from '../../fixtures/websocket-fixtures';
import { defaultTestConfig } from '../../utils/test-config';

/**
 * Core Message Sending WebSocket Event Analysis
 * Tests different message sending methods and viewing states between two users
 */
test.describe('Message Sending WebSocket Event Analysis', () => {

  test('Scenario 1: User1 sends via WebSocket, User2 not viewing', async ({ 
    user1WSClient, 
    user2WSClient, 
    testChannelId 
  }) => {
    test.setTimeout(60000);
    // Setup connections
    await user1WSClient.connect();
    await user2WSClient.connect();
    
    await user1WSClient.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
    await user2WSClient.login(defaultTestConfig.user2.username, defaultTestConfig.user2.password);

    // User1 subscribes to room (viewing/sending)
    await user1WSClient.subscribeToRoomEvents(testChannelId);
    
    // User2 subscribes to user notifications but NOT room events (not viewing)
    await user2WSClient.subscribeToUserNotifications();

    // Clear events and send message
    user1WSClient.clearEvents();
    user2WSClient.clearEvents();

    const testMessage = `WebSocket message - User2 NOT viewing - ${Date.now()}`;
    await user1WSClient.sendMessageToChannel(testChannelId, testMessage);
    
    // Wait for events
    await new Promise(resolve => setTimeout(resolve, 3000));

    const user1Events = user1WSClient.getEvents();
    const user2Events = user2WSClient.getEvents();

    // Validate minimum event counts - User2 NOT viewing should get at least 2 events
    expect(user2Events.length).toBeGreaterThanOrEqual(2); // notification + rooms-changed minimum
    expect(user1Events.length).toBeGreaterThanOrEqual(1); // sender gets at least 1 event
  });

  test('Scenario 2: User1 sends via WebSocket, User2 IS viewing', async ({ 
    user1WSClient, 
    user2WSClient, 
    testChannelId 
  }) => {
    test.setTimeout(60000);
    // Setup connections
    await user1WSClient.connect();
    await user2WSClient.connect();
    
    await user1WSClient.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
    await user2WSClient.login(defaultTestConfig.user2.username, defaultTestConfig.user2.password);

    // Both users subscribe to room (both viewing)
    await user1WSClient.subscribeToRoomEvents(testChannelId);
    await user2WSClient.subscribeToRoomEvents(testChannelId);
    
    // User2 also subscribes to user notifications
    await user2WSClient.subscribeToUserNotifications();

    // Clear events and send message
    user1WSClient.clearEvents();
    user2WSClient.clearEvents();

    const testMessage = `WebSocket message - User2 IS viewing - ${Date.now()}`;
    await user1WSClient.sendMessageToChannel(testChannelId, testMessage);
    
    // Wait for events
    await new Promise(resolve => setTimeout(resolve, 3000));

    const user1Events = user1WSClient.getEvents();
    const user2Events = user2WSClient.getEvents();

    // Validate minimum event counts - User2 IS viewing should get at least 3 events
    expect(user2Events.length).toBeGreaterThanOrEqual(3); // room message + notification + rooms-changed minimum
    expect(user1Events.length).toBeGreaterThanOrEqual(1); // sender gets at least 1 event
  });

  test('Scenario 3: User1 sends via REST API, User2 not viewing', async ({ 
    user1WSClient, 
    user2WSClient, 
    user1APIClient,
    testChannelId 
  }) => {
    // Setup connections
    await user1WSClient.connect();
    await user2WSClient.connect();
    
    await user1WSClient.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
    await user2WSClient.login(defaultTestConfig.user2.username, defaultTestConfig.user2.password);

    // User2 subscribes to user notifications but NOT room events (not viewing)
    await user2WSClient.subscribeToUserNotifications();

    // Clear events and send message via REST API
    user2WSClient.clearEvents();

    const testMessage = `REST API message - User2 NOT viewing - ${Date.now()}`;
    const response = await user1APIClient.sendMessage(testChannelId, testMessage);
    expect(response.success).toBe(true);
    
    // Wait for WebSocket events to be triggered via changestream
    await new Promise(resolve => setTimeout(resolve, 4000));

    const user2Events = user2WSClient.getEvents();

    // Validate that REST API triggered WebSocket events
    expect(user2Events.length).toBeGreaterThan(0);
  });
});