import { test } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Allure reporting helper functions
 */

export class AllureHelper {
  /**
   * Execute a step with Allure reporting
   */
  static async step<T>(name: string, body: () => Promise<T>): Promise<T> {
    return await test.step(name, body);
  }

  /**
   * Log data to console for Allure to capture
   * Allure will automatically capture console outputs
   */
  static logForAllure(name: string, data: any) {
    console.log(`[ALLURE-DATA] ${name}:`, typeof data === 'object' ? JSON.stringify(data, null, 2) : data);
  }

  /**
   * Log JSON data
   */
  static logJSON(name: string, json: any) {
    console.log(`[ALLURE-JSON] ${name}:`);
    console.log(JSON.stringify(json, null, 2));
  }

  /**
   * Log text data
   */
  static logText(name: string, text: string) {
    console.log(`[ALLURE-TEXT] ${name}: ${text}`);
  }

  /**
   * Log WebSocket events
   */
  static logWebSocketEvents(name: string, events: any[]) {
    const eventSummary = events.map((event, idx) => ({
      index: idx + 1,
      eventName: event.eventName || 'unknown',
      collection: event.message?.collection || 'unknown',
      timestamp: event.timestamp || new Date().toISOString()
    }));

    console.log(`[ALLURE-WEBSOCKET] ${name}:`);
    console.log(JSON.stringify(eventSummary, null, 2));
  }

  /**
   * Create a step with automatic error handling
   */
  static async safeStep<T>(name: string, body: () => Promise<T>): Promise<T> {
    try {
      return await test.step(name, body);
    } catch (error: any) {
      console.error(`[ALLURE-ERROR] Error in step: ${name}`);
      console.error(error.toString());
      throw error;
    }
  }

  /**
   * Helper methods for the new Allure Playwright API
   * These will work when using allure-playwright reporter
   */
  
  static attachJSON(name: string, json: any) {
    // For allure-playwright, logging is the primary way to capture data
    this.logJSON(name, json);
  }

  static attachText(name: string, text: string) {
    // For allure-playwright, logging is the primary way to capture data
    this.logText(name, text);
  }

  static attachWebSocketEvents(name: string, events: any[]) {
    // For allure-playwright, logging is the primary way to capture data
    this.logWebSocketEvents(name, events);
  }
}