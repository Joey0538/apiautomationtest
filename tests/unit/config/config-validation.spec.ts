import { test, expect } from '@playwright/test';
import { defaultTestConfig } from '../../utils/test-config';

test.describe('Configuration Tests', () => {
  test('should load default test configuration', () => {
    expect(defaultTestConfig).toBeDefined();
    expect(defaultTestConfig.url).toBeDefined();
    expect(defaultTestConfig.user1).toBeDefined();
    expect(defaultTestConfig.user2).toBeDefined();
    expect(defaultTestConfig.user1.username).toBeDefined();
    expect(defaultTestConfig.user1.password).toBeDefined();
    expect(defaultTestConfig.user2.username).toBeDefined();
    expect(defaultTestConfig.user2.password).toBeDefined();
    
    console.log('✅ Configuration loaded successfully');
    console.log(`  - URL: ${defaultTestConfig.url}`);
    console.log(`  - User1: ${defaultTestConfig.user1.username}`);
    console.log(`  - User2: ${defaultTestConfig.user2.username}`);
  });

  test('should have valid timeout configuration', () => {
    expect(defaultTestConfig.timeout).toBeDefined();
    expect(typeof defaultTestConfig.timeout).toBe('number');
    expect(defaultTestConfig.timeout).toBeGreaterThan(0);
    
    console.log(`✅ Timeout configured: ${defaultTestConfig.timeout}ms`);
  });
});