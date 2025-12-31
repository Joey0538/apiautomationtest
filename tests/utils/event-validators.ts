export interface WebSocketEvent {
  timestamp: Date;
  message: any;
  eventName?: string;
  args?: any[];
}

export interface EventValidation {
  eventName: string;
  count: number;
  requiredFields?: string[];
}

export class EventValidator {
  private events: WebSocketEvent[] = [];

  addEvent(event: WebSocketEvent): void {
    this.events.push(event);
  }

  validateEvents(validations: EventValidation[]): boolean {
    for (const validation of validations) {
      const matchingEvents = this.events.filter(event => 
        event.eventName === validation.eventName
      );

      if (matchingEvents.length !== validation.count) {
        console.error(`Expected ${validation.count} ${validation.eventName} events, got ${matchingEvents.length}`);
        return false;
      }

      if (validation.requiredFields) {
        for (const event of matchingEvents) {
          for (const field of validation.requiredFields) {
            if (!this.hasNestedProperty(event.message, field)) {
              console.error(`Event ${validation.eventName} missing required field: ${field}`);
              return false;
            }
          }
        }
      }
    }

    return true;
  }

  getEventsByName(eventName: string): WebSocketEvent[] {
    return this.events.filter(event => event.eventName === eventName);
  }

  clearEvents(): void {
    this.events = [];
  }

  private hasNestedProperty(obj: any, path: string): boolean {
    const keys = path.split('.');
    let current = obj;

    for (const key of keys) {
      if (current && typeof current === 'object' && key in current) {
        current = current[key];
      } else {
        return false;
      }
    }

    return current !== undefined;
  }
}