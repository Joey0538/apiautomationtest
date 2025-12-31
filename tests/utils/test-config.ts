import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

export interface TestConfig {
  url: string;
  user1: {
    username: string;
    password: string;
  };
  user2: {
    username: string;
    password: string;
  };
  channelName?: string;
  timeout?: number;
}

export interface TestUser {
  username: string;
  password: string;
}

export const defaultTestConfig: TestConfig = {
  url: process.env.ROCKETCHAT_URL || 'http://localhost:3000',
  user1: {
    username: process.env.USER1_USERNAME || 'ashwinit',
    password: process.env.USER1_PASSWORD || '1234'
  },
  user2: {
    username: process.env.USER2_USERNAME || 'jspalle',
    password: process.env.USER2_PASSWORD || '1234'
  },
  channelName: process.env.TEST_CHANNEL_NAME || 'test',
  timeout: parseInt(process.env.TEST_TIMEOUT || '30000')
};