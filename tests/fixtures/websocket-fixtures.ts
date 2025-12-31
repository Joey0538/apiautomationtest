import { test as base } from '@playwright/test';
import { RocketChatWebSocketClient } from '../../helpers/rocketchat-websocket-client';
import { RocketChatAPIClient } from '../../helpers/rocketchat-api-client';
import { defaultTestConfig } from '../utils/test-config';
import { EventValidator } from '../utils/event-validators';

export interface WebSocketFixtures {
  user1WSClient: RocketChatWebSocketClient;
  user2WSClient: RocketChatWebSocketClient;
  user1APIClient: RocketChatAPIClient;
  user2APIClient: RocketChatAPIClient;
  eventValidator: EventValidator;
  testChannelId: string;
}

export const test = base.extend<WebSocketFixtures>({
  user1WSClient: async ({}, use) => {
    const client = new RocketChatWebSocketClient(defaultTestConfig.url);
    await use(client);
    if (client) client.disconnect();
  },

  user2WSClient: async ({}, use) => {
    const client = new RocketChatWebSocketClient(defaultTestConfig.url);
    await use(client);
    if (client) client.disconnect();
  },

  user1APIClient: async ({}, use) => {
    const client = new RocketChatAPIClient(defaultTestConfig.url);
    await use(client);
  },

  user2APIClient: async ({}, use) => {
    const client = new RocketChatAPIClient(defaultTestConfig.url);
    await use(client);
  },

  eventValidator: async ({}, use) => {
    const validator = new EventValidator();
    await use(validator);
    validator.clearEvents();
  },

  testChannelId: async ({ user1APIClient }, use) => {
    // Login user1 and get test channel ID
    await user1APIClient.login(defaultTestConfig.user1.username, defaultTestConfig.user1.password);
    
    try {
      // Try to get the room ID for the test channel
      const channelId = await user1APIClient.getRoomId(defaultTestConfig.channelName!);
      await use(channelId);
    } catch (error) {
      // If channel doesn't exist, join it (this might create it or throw error)
      try {
        await user1APIClient.joinChannel(defaultTestConfig.channelName!);
        const channelId = await user1APIClient.getRoomId(defaultTestConfig.channelName!);
        await use(channelId);
      } catch (joinError) {
        console.error(`Could not get/join channel ${defaultTestConfig.channelName}:`, joinError);
        throw new Error(`Test channel '${defaultTestConfig.channelName}' not available`);
      }
    }
  }
});

export { expect } from '@playwright/test';