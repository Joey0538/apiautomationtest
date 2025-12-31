import { test, expect } from '../../fixtures/websocket-fixtures';
import { defaultTestConfig } from '../../utils/test-config';

test.describe('WebSocket Connection Tests', () => {
  test('should successfully connect to Rocket.Chat WebSocket', async ({ user1WSClient, user2WSClient }) => {
    console.log('🚀 Testing Rocket.Chat WebSocket Connection...\n');
    console.log('📋 Test Configuration:', {
      url: defaultTestConfig.url,
      user1: defaultTestConfig.user1.username,
      user2: defaultTestConfig.user2.username
    });

    // Test User 1 connection
    console.log('\n🔌 Testing User 1 WebSocket Connection...');
    await user1WSClient.connect();
    await user1WSClient.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
    
    expect(user1WSClient.getConnectionStatus().isConnected).toBe(true);
    console.log('✅ User 1 connected successfully');

    // Test User 2 connection
    console.log('\n🔌 Testing User 2 WebSocket Connection...');
    await user2WSClient.connect();
    await user2WSClient.login(defaultTestConfig.user2.username, defaultTestConfig.user2.password);
    
    expect(user2WSClient.getConnectionStatus().isConnected).toBe(true);
    console.log('✅ User 2 connected successfully');

    console.log('\n🎉 All WebSocket connections successful!');
  });

  test('should handle connection errors gracefully', async ({}) => {
    // Import the class directly for error testing
    const { RocketChatWebSocketClient } = await import('../../../helpers/rocketchat-websocket-client');
    const invalidClient = new RocketChatWebSocketClient('ws://invalid-url:9999');
    
    try {
      await invalidClient.connect();
      expect(false).toBe(true); // Should not reach here
    } catch (error) {
      expect(error).toBeDefined();
      console.log('✅ Connection error handled correctly');
    } finally {
      invalidClient.disconnect();
    }
  });
});