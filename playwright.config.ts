import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

export default defineConfig({
  testDir: './',
  testMatch: ['**/*.spec.ts', '**/*.test.ts'],
  fullyParallel: false, // Run tests sequentially to avoid conflicts
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1, // Use single worker to avoid WebSocket connection conflicts
  reporter: [
    ['html'],
    ['list'],
    ['allure-playwright', {
      outputFolder: 'allure-results',
      detail: true,
      suiteTitle: false,
    }]
  ],
  use: {
    baseURL: process.env.ROCKETCHAT_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    headless: process.env.HEADLESS_MODE === 'true',
    video: 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  // Disable webServer check for now
  // webServer: {
  //   command: 'echo "Assuming Rocket.Chat is already running on localhost:3000"',
  //   url: process.env.ROCKETCHAT_URL || 'http://localhost:3000',
  //   reuseExistingServer: true,
  //   timeout: 10000,
  // },
});