import { RocketChatWebSocketClient } from '../../helpers/rocketchat-websocket-client';
import { RocketChatAPIClient } from '../../helpers/rocketchat-api-client';
import { WebSocketEvent } from './event-validators';

export interface TestScenario {
  name: string;
  user1Action: () => Promise<void>;
  user2Setup: 'viewing' | 'not-viewing';
  expectedEvents: {
    user2EventCount: number;
    hasNotification: boolean;
  };
  description?: string;
}

export class ScenarioRunner {
  constructor(
    private user1Client: RocketChatWebSocketClient,
    private user2Client: RocketChatWebSocketClient,
    private user1API: RocketChatAPIClient,
    private roomId: string
  ) {}

  async runScenario(scenario: TestScenario): Promise<WebSocketEvent[]> {
    console.log(`🎬 Running scenario: ${scenario.name}`);
    if (scenario.description) {
      console.log(`   ${scenario.description}`);
    }

    // Setup user2 based on scenario requirements
    if (scenario.user2Setup === 'viewing') {
      console.log('   👁️ User2 viewing room (subscribed to room events)');
      await this.user2Client.subscribeToRoomEvents(this.roomId);
    } else {
      console.log('   🚫 User2 NOT viewing room (no room subscription)');
    }
    
    // Always subscribe to user notifications to monitor all events
    await this.user2Client.subscribeToUserNotifications();

    // Clear any existing events
    this.user2Client.clearEvents();

    // Execute the user1 action
    console.log('   🎯 Executing user1 action...');
    await scenario.user1Action();

    // Wait for WebSocket events to propagate
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Get and return the events for validation
    const events = this.user2Client.getEvents();
    console.log(`   📊 User2 received ${events.length} WebSocket events`);

    return events;
  }

  // Public methods to access clients when needed for complex scenarios
  async subscribeUser2ToRoom(): Promise<void> {
    await this.user2Client.subscribeToRoomEvents(this.roomId);
  }

  async subscribeUser2ToNotifications(): Promise<void> {
    await this.user2Client.subscribeToUserNotifications();
  }

  clearUser2Events(): void {
    this.user2Client.clearEvents();
  }

  getUser2Events(): WebSocketEvent[] {
    return this.user2Client.getEvents();
  }

  // For scenarios that need access to user1 client
  async subscribeUser1ToRoom(): Promise<void> {
    await this.user1Client.subscribeToRoomEvents(this.roomId);
  }

  clearUser1Events(): void {
    this.user1Client.clearEvents();
  }

  getUser1Events(): WebSocketEvent[] {
    return this.user1Client.getEvents();
  }

  async validateScenarioResults(events: WebSocketEvent[], scenario: TestScenario): Promise<boolean> {
    let isValid = true;
    const validationResults: string[] = [];

    // Validate event count
    if (events.length === scenario.expectedEvents.user2EventCount) {
      validationResults.push(`✅ Event count: ${events.length} (expected: ${scenario.expectedEvents.user2EventCount})`);
    } else {
      validationResults.push(`❌ Event count: ${events.length} (expected: ${scenario.expectedEvents.user2EventCount})`);
      isValid = false;
    }

    // Validate notification presence
    const notificationEvents = events.filter(e => 
      e.message?.fields?.eventName?.includes('notification') ||
      e.message?.collection === 'stream-notify-user' && e.message?.fields?.eventName?.includes('/notification')
    );
    
    const hasNotification = notificationEvents.length > 0;
    if (hasNotification === scenario.expectedEvents.hasNotification) {
      validationResults.push(`✅ Notification: ${hasNotification ? 'present' : 'suppressed'} (as expected)`);
    } else {
      validationResults.push(`❌ Notification: ${hasNotification ? 'present' : 'suppressed'} (expected: ${scenario.expectedEvents.hasNotification ? 'present' : 'suppressed'})`);
      isValid = false;
    }

    // Log detailed event breakdown
    const eventBreakdown = this.analyzeEventTypes(events);
    validationResults.push('📋 Event breakdown:');
    Object.entries(eventBreakdown).forEach(([type, count]) => {
      validationResults.push(`   ${type}: ${count}`);
    });

    console.log(`   ${validationResults.join('\n   ')}`);
    return isValid;
  }

  private analyzeEventTypes(events: WebSocketEvent[]): {[key: string]: number} {
    return events.reduce((acc: {[key: string]: number}, event) => {
      let eventType = 'unknown';
      
      if (event.message?.fields?.eventName?.includes('rooms-changed')) {
        eventType = 'rooms-changed';
      } else if (event.message?.fields?.eventName?.includes('notification')) {
        eventType = 'notification';
      } else if (event.message?.fields?.eventName?.includes('subscriptions-changed')) {
        eventType = 'subscriptions-changed';
      } else if (event.message?.collection === 'stream-room-messages') {
        eventType = 'room-message';
      } else if (event.message?.msg === 'ready') {
        eventType = 'ready';
      } else if (event.message?.msg === 'result') {
        eventType = 'method-result';
      }

      acc[eventType] = (acc[eventType] || 0) + 1;
      return acc;
    }, {});
  }
}