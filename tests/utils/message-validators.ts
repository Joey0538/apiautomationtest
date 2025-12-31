import { WebSocketEvent } from './event-validators';

export interface MessageEventValidation {
  expectedSender: string;
  expectedContent: string;
  expectedRoom: string;
}

export interface NotificationValidation {
  expectedTitle?: string;
  expectedText?: string;
  shouldContainMention?: boolean;
  mentionedUser?: string;
}

export class MessageEventValidator {
  
  /**
   * Validate that a message event contains expected content
   */
  static validateMessageEvent(event: WebSocketEvent, validation: MessageEventValidation): boolean {
    const message = event.message?.fields?.args?.[0];
    
    if (!message) return false;
    
    const senderMatch = message.u?.username === validation.expectedSender;
    const contentMatch = message.msg?.includes(validation.expectedContent);
    const roomMatch = message.rid === validation.expectedRoom;
    
    return senderMatch && contentMatch && roomMatch;
  }

  /**
   * Validate notification event content and structure
   */
  static validateNotificationEvent(event: WebSocketEvent, validation: NotificationValidation): boolean {
    const notification = event.message?.fields?.args?.[0];
    
    if (!notification) return false;
    
    // Check if it's actually a notification event
    const isNotificationEvent = event.message?.fields?.eventName?.includes('/notification');
    if (!isNotificationEvent) return false;
    
    let isValid = true;
    
    if (validation.expectedTitle && !notification.title?.includes(validation.expectedTitle)) {
      isValid = false;
    }
    
    if (validation.expectedText && !notification.text?.includes(validation.expectedText)) {
      isValid = false;
    }
    
    if (validation.shouldContainMention && validation.mentionedUser) {
      const containsMention = notification.text?.includes(`@${validation.mentionedUser}`);
      if (!containsMention) isValid = false;
    }
    
    return isValid;
  }

  /**
   * Validate event counts based on user viewing state
   */
  static validateEventCounts(
    events: WebSocketEvent[], 
    userState: 'viewing' | 'not-viewing'
  ): { isValid: boolean; details: string[] } {
    const details: string[] = [];
    let isValid = true;
    
    const expectedCount = userState === 'viewing' ? 2 : 3;
    const actualCount = events.length;
    
    if (actualCount === expectedCount) {
      details.push(`✅ Event count: ${actualCount} (expected for ${userState})`);
    } else {
      details.push(`❌ Event count: ${actualCount}, expected ${expectedCount} for ${userState}`);
      isValid = false;
    }
    
    // Check for notification suppression when viewing
    const hasNotificationEvent = events.some(e => 
      e.message?.fields?.eventName?.includes('/notification')
    );
    
    if (userState === 'viewing' && hasNotificationEvent) {
      details.push('❌ Notification event should be suppressed when viewing');
      isValid = false;
    } else if (userState === 'not-viewing' && !hasNotificationEvent) {
      details.push('❌ Notification event missing when not viewing');
      isValid = false;
    } else {
      details.push(`✅ Notification ${hasNotificationEvent ? 'present' : 'suppressed'} (correct for ${userState})`);
    }
    
    return { isValid, details };
  }

  /**
   * Analyze and categorize all events in a collection
   */
  static analyzeEventTypes(events: WebSocketEvent[]): EventAnalysis {
    const analysis: EventAnalysis = {
      total: events.length,
      byType: {},
      byCollection: {},
      notifications: [],
      roomMessages: [],
      subscriptionChanges: []
    };
    
    events.forEach(event => {
      // Categorize by message type
      const msgType = event.message?.msg || 'unknown';
      analysis.byType[msgType] = (analysis.byType[msgType] || 0) + 1;
      
      // Categorize by collection
      const collection = event.message?.collection || 'no-collection';
      analysis.byCollection[collection] = (analysis.byCollection[collection] || 0) + 1;
      
      // Extract specific event types
      if (event.message?.fields?.eventName?.includes('/notification')) {
        analysis.notifications.push(event);
      }
      
      if (event.message?.collection === 'stream-room-messages') {
        analysis.roomMessages.push(event);
      }
      
      if (event.message?.fields?.eventName?.includes('subscriptions-changed')) {
        analysis.subscriptionChanges.push(event);
      }
    });
    
    return analysis;
  }

  /**
   * Generate a human-readable report of event analysis
   */
  static generateEventReport(events: WebSocketEvent[]): string[] {
    const analysis = this.analyzeEventTypes(events);
    const report: string[] = [];
    
    report.push(`📊 Event Analysis Report (${analysis.total} total events)`);
    report.push('');
    
    if (Object.keys(analysis.byType).length > 0) {
      report.push('🏷️ Events by Type:');
      Object.entries(analysis.byType).forEach(([type, count]) => {
        report.push(`   ${type}: ${count}`);
      });
      report.push('');
    }
    
    if (Object.keys(analysis.byCollection).length > 0) {
      report.push('📚 Events by Collection:');
      Object.entries(analysis.byCollection).forEach(([collection, count]) => {
        report.push(`   ${collection}: ${count}`);
      });
      report.push('');
    }
    
    if (analysis.notifications.length > 0) {
      report.push(`🔔 Notifications (${analysis.notifications.length}):`);
      analysis.notifications.forEach((event, idx) => {
        const notification = event.message?.fields?.args?.[0];
        report.push(`   ${idx + 1}. ${notification?.title || 'No title'}: ${notification?.text || 'No text'}`);
      });
      report.push('');
    }
    
    if (analysis.roomMessages.length > 0) {
      report.push(`💬 Room Messages (${analysis.roomMessages.length}):`);
      analysis.roomMessages.forEach((event, idx) => {
        const message = event.message?.fields?.args?.[0];
        report.push(`   ${idx + 1}. ${message?.u?.username || 'Unknown'}: ${message?.msg || 'No content'}`);
      });
      report.push('');
    }
    
    return report;
  }

  /**
   * Find specific events by criteria
   */
  static findEvents(events: WebSocketEvent[], criteria: {
    eventName?: string;
    collection?: string;
    messageType?: string;
    containsText?: string;
  }): WebSocketEvent[] {
    return events.filter(event => {
      if (criteria.eventName && !event.message?.fields?.eventName?.includes(criteria.eventName)) {
        return false;
      }
      
      if (criteria.collection && event.message?.collection !== criteria.collection) {
        return false;
      }
      
      if (criteria.messageType && event.message?.msg !== criteria.messageType) {
        return false;
      }
      
      if (criteria.containsText) {
        const eventText = JSON.stringify(event.message).toLowerCase();
        if (!eventText.includes(criteria.containsText.toLowerCase())) {
          return false;
        }
      }
      
      return true;
    });
  }
}

export interface EventAnalysis {
  total: number;
  byType: {[key: string]: number};
  byCollection: {[key: string]: number};
  notifications: WebSocketEvent[];
  roomMessages: WebSocketEvent[];
  subscriptionChanges: WebSocketEvent[];
}