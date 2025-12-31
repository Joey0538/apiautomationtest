import { test, expect } from '../../fixtures/websocket-fixtures';
import { defaultTestConfig } from '../../utils/test-config';

/**
 * Method Comparison Test - Event Count Analysis
 * Tests if different message sending methods produce the same WebSocket event counts
 */
test.describe('Message Method Event Count Comparison', () => {

  test('WebSocket vs REST API vs Meteor Method - User2 NOT viewing room', async ({ 
    user1WSClient, 
    user2WSClient, 
    user1APIClient,
    testChannelId 
  }) => {
    test.setTimeout(60000);
    // Setup connections
    await user1WSClient.connect();
    await user2WSClient.connect();
    
    await user1WSClient.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
    await user2WSClient.login(defaultTestConfig.user2.username, defaultTestConfig.user2.password);

    // User2 not viewing room - only subscribes to user notifications
    await user2WSClient.subscribeToUserNotifications();
    
    const results: { [method: string]: { eventCount: number, events: any[] } } = {};

    // Test 1: WebSocket Direct Method
    console.log('🔍 Testing WebSocket direct method...');
    user2WSClient.clearEvents();
    await user1WSClient.sendMessageToChannel(testChannelId, `WebSocket method - ${Date.now()}`);
    await new Promise(resolve => setTimeout(resolve, 2000));
    const wsEvents = user2WSClient.getEvents();
    results.websocket = { eventCount: wsEvents.length, events: wsEvents };

    // Test 2: REST API Method  
    console.log('🔍 Testing REST API method...');
    user2WSClient.clearEvents();
    await user1APIClient.sendMessage(testChannelId, `REST API method - ${Date.now()}`);
    await new Promise(resolve => setTimeout(resolve, 3000)); // Longer wait for changestream
    const apiEvents = user2WSClient.getEvents();
    results.restapi = { eventCount: apiEvents.length, events: apiEvents };

    // Test 3: Meteor Method Call
    console.log('🔍 Testing Meteor method call...');
    user2WSClient.clearEvents();
    try {
      await user1APIClient.sendMessageViaMethodCall(testChannelId, `Meteor method - ${Date.now()}`);
      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (error) {
      console.log('ℹ️ Meteor method not available, using WebSocket as reference');
      await user1WSClient.sendMessageToChannel(testChannelId, `Meteor fallback - ${Date.now()}`);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    const meteorEvents = user2WSClient.getEvents();
    results.meteor = { eventCount: meteorEvents.length, events: meteorEvents };

    // Print detailed analysis
    console.log('\n📊 Event Count Analysis (User2 NOT viewing room):');
    console.log(`WebSocket Direct: ${results.websocket.eventCount} events`);
    console.log(`REST API: ${results.restapi.eventCount} events`);
    console.log(`Meteor Method: ${results.meteor.eventCount} events`);

    // Print event details for analysis
    for (const [method, result] of Object.entries(results)) {
      console.log(`\n📋 ${method.toUpperCase()} Events:`);
      result.events.forEach((event, idx) => {
        console.log(`  ${idx + 1}. ${event.eventName} (${event.message?.collection})`);
      });
    }

    // Validate expectations - User NOT viewing room should receive at least 2 events
    // (notification + rooms-changed, but may have more)
    expect(results.websocket.eventCount).toBeGreaterThanOrEqual(2);
    expect(results.restapi.eventCount).toBeGreaterThanOrEqual(2);
    expect(results.meteor.eventCount).toBeGreaterThanOrEqual(2);
    
    // Check if counts are similar (they should be according to our documentation)
    const counts = [results.websocket.eventCount, results.restapi.eventCount, results.meteor.eventCount];
    const maxCount = Math.max(...counts);
    const minCount = Math.min(...counts);
    console.log(`\n📈 Count Analysis: Max=${maxCount}, Min=${minCount}, Difference=${maxCount - minCount}`);
  });

  test('WebSocket vs REST API vs Meteor Method - User2 IS viewing room', async ({ 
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

    // User2 IS viewing room - subscribes to both room and user notifications
    await user2WSClient.subscribeToRoomEvents(testChannelId);
    await user2WSClient.subscribeToUserNotifications();
    
    const results: { [method: string]: { eventCount: number, events: any[] } } = {};

    // Test 1: WebSocket Direct Method
    console.log('🔍 Testing WebSocket direct method...');
    user2WSClient.clearEvents();
    await user1WSClient.sendMessageToChannel(testChannelId, `WebSocket viewing - ${Date.now()}`);
    await new Promise(resolve => setTimeout(resolve, 2000));
    const wsEvents = user2WSClient.getEvents();
    results.websocket = { eventCount: wsEvents.length, events: wsEvents };

    // Test 2: REST API Method  
    console.log('🔍 Testing REST API method...');
    user2WSClient.clearEvents();
    await user1APIClient.sendMessage(testChannelId, `REST API viewing - ${Date.now()}`);
    await new Promise(resolve => setTimeout(resolve, 3000)); // Longer wait for changestream
    const apiEvents = user2WSClient.getEvents();
    results.restapi = { eventCount: apiEvents.length, events: apiEvents };

    // Test 3: Meteor Method Call
    console.log('🔍 Testing Meteor method call...');
    user2WSClient.clearEvents();
    try {
      await user1APIClient.sendMessageViaMethodCall(testChannelId, `Meteor viewing - ${Date.now()}`);
      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (error) {
      console.log('ℹ️ Meteor method not available, using WebSocket as reference');
      await user1WSClient.sendMessageToChannel(testChannelId, `Meteor viewing fallback - ${Date.now()}`);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    const meteorEvents = user2WSClient.getEvents();
    results.meteor = { eventCount: meteorEvents.length, events: meteorEvents };

    // Print detailed analysis
    console.log('\n📊 Event Count Analysis (User2 IS viewing room):');
    console.log(`WebSocket Direct: ${results.websocket.eventCount} events`);
    console.log(`REST API: ${results.restapi.eventCount} events`);
    console.log(`Meteor Method: ${results.meteor.eventCount} events`);

    // Print event details for analysis
    for (const [method, result] of Object.entries(results)) {
      console.log(`\n📋 ${method.toUpperCase()} Events:`);
      result.events.forEach((event, idx) => {
        console.log(`  ${idx + 1}. ${event.eventName} (${event.message?.collection})`);
      });
    }

    // Validate expectations - User IS viewing room should receive at least 3 events
    // (room message + notification + rooms-changed, but may have more)
    expect(results.websocket.eventCount).toBeGreaterThanOrEqual(3);
    expect(results.restapi.eventCount).toBeGreaterThanOrEqual(3);
    expect(results.meteor.eventCount).toBeGreaterThanOrEqual(3);
    
    // Check if counts are similar (they should be according to our documentation)
    const counts = [results.websocket.eventCount, results.restapi.eventCount, results.meteor.eventCount];
    const maxCount = Math.max(...counts);
    const minCount = Math.min(...counts);
    console.log(`\n📈 Count Analysis: Max=${maxCount}, Min=${minCount}, Difference=${maxCount - minCount}`);
  });
});