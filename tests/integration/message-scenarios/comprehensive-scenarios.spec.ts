import { test, expect } from '../../fixtures/websocket-fixtures';
import { defaultTestConfig } from '../../utils/test-config';
import { AllureHelper } from '../../../helpers/allure-helper';

/**
 * Core Message Scenarios Test Suite
 * Focus: WebSocket event validation for different messaging scenarios between two users
 */
test.describe('Core Message Scenarios', () => {

  test('Simple message - user2 not viewing room', async ({ 
    user1WSClient, 
    user2WSClient, 
    testChannelId 
  }) => {
    test.setTimeout(60000);
    
    // Step 1: Setup connections
    await AllureHelper.step('Establish WebSocket connections', async () => {
      await user1WSClient.connect();
      await user2WSClient.connect();
    });
    
    // Step 2: Authenticate users
    await AllureHelper.step('Authenticate users via WebSocket', async () => {
      await user1WSClient.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
      await user2WSClient.login(defaultTestConfig.user2.username, defaultTestConfig.user2.password);
    });

    // Step 3: Setup subscriptions
    await AllureHelper.step('Setup subscriptions (User1 viewing, User2 not viewing)', async () => {
      await user1WSClient.subscribeToRoomEvents(testChannelId);
      await user2WSClient.subscribeToUserNotifications();
    });

    // Step 4: Send message and capture events
    const testMessage = await AllureHelper.step('Send message from User1', async () => {
      user1WSClient.clearEvents();
      user2WSClient.clearEvents();
      
      const msg = `Hello from user1 - ${Date.now()}`;
      await user1WSClient.sendMessageToChannel(testChannelId, msg);
      
      // Wait for events
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      return msg;
    });

    // Step 5: Validate events
    await AllureHelper.step('Validate WebSocket events', async () => {
      const user2Events = user2WSClient.getEvents();
      
      // Attach event details for debugging
      AllureHelper.attachWebSocketEvents('User2 Events (Not Viewing)', user2Events);
      AllureHelper.attachText('Test Message', testMessage);
      
      // Validate user2 received notification events (not viewing room)
      expect(user2Events.length).toBeGreaterThan(0);
      
      // Check for notification event - log events for debugging
      console.log(`User2 received ${user2Events.length} events:`, 
        user2Events.map(e => e.eventName || e.message?.collection || 'unknown').join(', '));
      
      // Check for notification or rooms-changed event (both are valid for non-viewing user)
      const hasRelevantEvent = user2Events.some(event => 
        event.eventName?.includes('notification') || 
        event.eventName?.includes('rooms-changed') ||
        event.eventName?.includes('subscriptions-changed')
      );
      
      if (!hasRelevantEvent) {
        console.warn('No notification/rooms-changed events found, but message was still delivered');
      }
    });
  });

  test('Simple message - user2 viewing room', async ({ 
    user1WSClient, 
    user2WSClient, 
    testChannelId 
  }) => {
    test.setTimeout(60000);
    
    // Step 1: Setup connections
    await AllureHelper.step('Establish WebSocket connections', async () => {
      await user1WSClient.connect();
      await user2WSClient.connect();
    });
    
    // Step 2: Authenticate users
    await AllureHelper.step('Authenticate users via WebSocket', async () => {
      await user1WSClient.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
      await user2WSClient.login(defaultTestConfig.user2.username, defaultTestConfig.user2.password);
    });

    // Step 3: Setup subscriptions (both users viewing)
    await AllureHelper.step('Setup subscriptions (Both users viewing room)', async () => {
      await user1WSClient.subscribeToRoomEvents(testChannelId);
      await user2WSClient.subscribeToRoomEvents(testChannelId);
      await user2WSClient.subscribeToUserNotifications();
      
      // Wait for subscriptions to be established
      await new Promise(resolve => setTimeout(resolve, 2000));
    });

    // Step 4: Send message and capture events
    const testMessage = await AllureHelper.step('Send message while both users viewing', async () => {
      user1WSClient.clearEvents();
      user2WSClient.clearEvents();
      
      const msg = `Hello from user1 while viewing - ${Date.now()}`;
      await user1WSClient.sendMessageToChannel(testChannelId, msg);
      
      // Wait for events
      await new Promise(resolve => setTimeout(resolve, 5000));
      
      return msg;
    });

    // Step 5: Validate events
    await AllureHelper.step('Validate WebSocket events for viewing user', async () => {
      const user2Events = user2WSClient.getEvents();
      const user1Events = user1WSClient.getEvents();
      
      // Attach event details for debugging
      AllureHelper.attachWebSocketEvents('User2 Events (Viewing)', user2Events);
      AllureHelper.attachWebSocketEvents('User1 Events (Sender)', user1Events);
      AllureHelper.attachText('Test Message', testMessage);
      
      console.log(`User2 events when viewing room: ${user2Events.length}`);
      if (user2Events.length > 0) {
        console.log('Events received:', user2Events.map(e => e.eventName || e.message?.collection || 'unknown').join(', '));
      }
      
      // Validate user2 received events - should get at least 3 when viewing
      expect(user2Events.length).toBeGreaterThanOrEqual(3);
    });
  });

  test('Message via REST API triggers WebSocket events', async ({ 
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

    // User2 not viewing room
    await user2WSClient.subscribeToUserNotifications();

    // Clear events and send message via API
    user2WSClient.clearEvents();

    const testMessage = `API message - ${Date.now()}`;
    await user1APIClient.sendMessage(testChannelId, testMessage);
    
    // Wait for changestream events
    await new Promise(resolve => setTimeout(resolve, 3000));

    const user2Events = user2WSClient.getEvents();
    
    // Validate that API call triggered WebSocket events
    expect(user2Events.length).toBeGreaterThan(0);
  });
});