import { test, expect } from '@playwright/test';
import { RocketChatWebSocketClient } from '../../../helpers/rocketchat-websocket-client';
import { defaultTestConfig } from '../../utils/test-config';

/**
 * WebSocket Disconnect Tests
 * Tests proper SockJS close frame handling to avoid server log errors
 */
test.describe('WebSocket Disconnect Behavior', () => {

  test('should disconnect cleanly without server errors', async () => {
    console.log('🔌 Testing clean WebSocket disconnect...');
    
    const client = new RocketChatWebSocketClient(defaultTestConfig.url);
    
    try {
      // Connect and authenticate
      await client.connect();
      await client.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
      
      // Verify connection is established
      expect(client.getConnectionStatus().isConnected).toBe(true);
      expect(client.getConnectionStatus().isAuthenticated).toBe(true);
      
      console.log('✅ Connection established successfully');
      
      // Test normal disconnect
      console.log('🔌 Testing normal disconnect...');
      client.disconnect();
      
      // Verify clean state after disconnect
      expect(client.getConnectionStatus().isConnected).toBe(false);
      expect(client.getConnectionStatus().isAuthenticated).toBe(false);
      expect(client.getConnectionStatus().userId).toBeNull();
      expect(client.getConnectionStatus().sessionId).toBeNull();
      
      console.log('✅ Normal disconnect completed cleanly');
      
    } catch (error) {
      // Ensure cleanup even if test fails
      try {
        client.disconnect();
      } catch (cleanupError) {
        console.warn('Cleanup error:', cleanupError);
      }
      throw error;
    }
  });

  test('should handle disconnect with custom reason', async () => {
    console.log('🔌 Testing disconnect with custom reason...');
    
    const client = new RocketChatWebSocketClient(defaultTestConfig.url);
    
    try {
      // Connect and authenticate
      await client.connect();
      await client.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
      
      expect(client.getConnectionStatus().isConnected).toBe(true);
      console.log('✅ Connection established for custom disconnect test');
      
      // Test disconnect with custom reason
      console.log('🔌 Testing disconnect with custom reason...');
      client.disconnectWithReason(1001, "Test completing");
      
      // Verify clean state after disconnect
      expect(client.getConnectionStatus().isConnected).toBe(false);
      expect(client.getConnectionStatus().isAuthenticated).toBe(false);
      
      console.log('✅ Custom disconnect completed cleanly');
      
    } catch (error) {
      // Ensure cleanup even if test fails
      try {
        client.disconnect();
      } catch (cleanupError) {
        console.warn('Cleanup error:', cleanupError);
      }
      throw error;
    }
  });

  test('should handle multiple disconnects gracefully', async () => {
    console.log('🔌 Testing multiple disconnect calls...');
    
    const client = new RocketChatWebSocketClient(defaultTestConfig.url);
    
    try {
      // Connect and authenticate
      await client.connect();
      await client.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
      
      expect(client.getConnectionStatus().isConnected).toBe(true);
      console.log('✅ Connection established for multiple disconnect test');
      
      // First disconnect
      client.disconnect();
      expect(client.getConnectionStatus().isConnected).toBe(false);
      
      // Second disconnect should not throw error
      client.disconnect();
      expect(client.getConnectionStatus().isConnected).toBe(false);
      
      // Third disconnect with reason should not throw error
      client.disconnectWithReason(1000, "Already disconnected");
      expect(client.getConnectionStatus().isConnected).toBe(false);
      
      console.log('✅ Multiple disconnects handled gracefully');
      
    } catch (error) {
      console.error('Multiple disconnect test failed:', error);
      throw error;
    }
  });

  test('should handle disconnect when connection never established', async () => {
    console.log('🔌 Testing disconnect without connection...');
    
    const client = new RocketChatWebSocketClient(defaultTestConfig.url);
    
    // Try to disconnect without connecting first
    expect(() => {
      client.disconnect();
    }).not.toThrow();
    
    expect(() => {
      client.disconnectWithReason(1000, "Never connected");
    }).not.toThrow();
    
    // State should remain disconnected
    expect(client.getConnectionStatus().isConnected).toBe(false);
    expect(client.getConnectionStatus().isAuthenticated).toBe(false);
    
    console.log('✅ Disconnect without connection handled gracefully');
  });

  test('should clean up state properly after failed connection', async () => {
    console.log('🔌 Testing disconnect after failed connection...');
    
    // Use invalid URL to simulate connection failure
    const client = new RocketChatWebSocketClient('ws://invalid-url:9999');
    
    try {
      await client.connect();
      // This should fail, but if it doesn't, clean up
      client.disconnect();
    } catch (error) {
      // Expected behavior - connection should fail
      console.log('✅ Connection failed as expected');
      
      // Test that disconnect works even after failed connection
      expect(() => {
        client.disconnect();
      }).not.toThrow();
      
      expect(client.getConnectionStatus().isConnected).toBe(false);
    }
    
    console.log('✅ Disconnect after failed connection handled gracefully');
  });
});