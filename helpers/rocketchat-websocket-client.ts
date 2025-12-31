import { WebSocket } from 'ws';
import * as crypto from 'crypto';

interface DDPMessage {
  msg: string;
  id?: string;
  version?: string;
  support?: string[];
  session?: string;
  error?: {
    reason?: string;
    error?: string;
    message?: string;
  };
  result?: any;
  collection?: string;
  fields?: {
    eventName: string;
    args: any[];
  };
  method?: string;
  params?: any[];
  name?: string;
}

interface LoginResult {
  id: string;
  token: string;
  tokenExpires: {
    $date: number;
  };
  type: string;
}

interface WebSocketEvent {
  timestamp: Date;
  message: DDPMessage;
  eventName?: string;
  args?: any[];
}

/**
 * RocketChat WebSocket Client that mimics the DDP/SockJS connection behavior
 */
export class RocketChatWebSocketClient {
  private baseUrl: string;
  private ws: WebSocket | null = null;
  private messageId: number = 1;
  private isConnected: boolean = false;
  private isAuthenticated: boolean = false;
  private userId: string | null = null;
  private messageHandlers: Map<string, (message: DDPMessage) => void> = new Map();
  private subscriptions: Map<string, string> = new Map();
  private events: WebSocketEvent[] = [];
  private sessionId: string | null = null;

  constructor(baseUrl: string = 'http://localhost:3000') {
    this.baseUrl = baseUrl.replace('http', 'ws').replace('https', 'wss');
  }

  /**
   * Generate a random session ID similar to SockJS
   */
  private generateSessionId(): string {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Connect to Rocket.Chat WebSocket
   */
  async connect(): Promise<void> {
    const sessionId = Math.floor(Math.random() * 1000);
    const serverId = this.generateSessionId();
    
    // Create SockJS-like WebSocket URL
    const wsUrl = `${this.baseUrl}/sockjs/${sessionId}/${serverId}/websocket`;
    
    
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(wsUrl, {
        headers: {
          'Origin': this.baseUrl.replace('ws://', 'http://').replace('wss://', 'https://'),
          'User-Agent': 'Mozilla/5.0 (compatible; RocketChat-Test-Client)',
        }
      });

      let connectionTimeout = setTimeout(() => {
        console.error('WebSocket connection timeout - no response from server');
        reject(new Error('Connection timeout'));
      }, 20000); // Increased to 20 seconds

      this.ws!.on('open', () => {
        clearTimeout(connectionTimeout);
        
        // SockJS sends 'o' on open
        // We need to wait for this before sending connect
      });

      this.ws!.on('message', (data: Buffer | ArrayBuffer | Buffer[]) => {
        try {
          const rawMessage = data.toString();
          
          // Handle SockJS protocol messages
          if (rawMessage === 'o') {
            this.isConnected = true;
            
            // Send DDP connect message after SockJS handshake
            this.sendDDPMessage({
              msg: 'connect',
              version: '1',
              support: ['1', 'pre2', 'pre1']
            });
            
            resolve();
            return;
          }
          
          if (rawMessage === 'h') {
            // Heartbeat from server
            return;
          }
          
          // SockJS wraps messages in array format: a["message"]
          if (rawMessage.startsWith('a[')) {
            const arrayContent = rawMessage.substring(2, rawMessage.length - 1);
            const messages = JSON.parse(`[${arrayContent}]`);
            
            messages.forEach((msgStr: string) => {
              const message = JSON.parse(msgStr) as DDPMessage;
              this.handleMessage(message);
            });
          }
        } catch (error) {
          // Parse error - ignore
        }
      });

      this.ws!.on('error', (error: Error) => {
        clearTimeout(connectionTimeout);
        reject(error);
      });

      this.ws!.on('close', (code: number, reason: string) => {
        this.isConnected = false;
        this.isAuthenticated = false;
      });
    });
  }

  /**
   * Handle incoming DDP messages
   */
  private handleMessage(message: DDPMessage): void {
    // Debug logging for troubleshooting
    if (message.msg === 'result' || message.msg === 'error' || message.msg === 'connected') {
      console.debug(`[DDP] Received ${message.msg}:`, message.id ? `id=${message.id}` : '');
    }

    switch (message.msg) {
      case 'connected':
        this.sessionId = message.session || null;
        break;

      case 'result':
        if (message.id && this.messageHandlers.has(message.id)) {
          const handler = this.messageHandlers.get(message.id);
          if (handler) {
            handler(message);
            this.messageHandlers.delete(message.id);
          }
        }
        break;

      case 'changed':
        // Capture notification events from stream-notify-user and room streams
        if ((message.collection === 'stream-notify-user' || 
             message.collection === 'stream-room-messages' ||
             message.collection?.includes('stream-notify')) && message.fields) {
          this.events.push({
            timestamp: new Date(),
            message: message,
            eventName: message.fields.eventName || `changed-${message.collection}`,
            args: Array.isArray(message.fields.args) ? message.fields.args : [message.fields]
          });
        }
        break;

      case 'added':
        // Also capture notification events that might come as 'added' messages
        if ((message.collection === 'stream-notify-user' || 
             message.collection === 'stream-room-messages' ||
             message.collection?.includes('stream-notify')) && message.fields) {
          this.events.push({
            timestamp: new Date(),
            message: message,
            eventName: message.fields.eventName || `added-${message.collection}`,
            args: Array.isArray(message.fields.args) ? message.fields.args : [message.fields]
          });
        }
        break;

      case 'removed':
        // Also capture notification events that might come as 'removed' messages
        if ((message.collection === 'stream-notify-user' || 
             message.collection === 'stream-room-messages' ||
             message.collection?.includes('stream-notify')) && message.fields) {
          this.events.push({
            timestamp: new Date(),
            message: message,
            eventName: message.fields.eventName || `removed-${message.collection}`,
            args: Array.isArray(message.fields.args) ? message.fields.args : [message.fields]
          });
        }
        break;

      case 'ping':
        // Respond to ping with pong
        this.sendDDPMessage({ msg: 'pong' });
        break;

      case 'error':
        break;

      case 'nosub':
        // Subscription management event - don't capture for event validation
        break;

      case 'ready':
        // Subscription management event - don't capture for event validation
        break;

      case 'stream':
        // Handle stream notifications which might be used for real-time events
        if ((message as any).collection?.includes('notify-user') || 
            (message as any).fields?.eventName) {
          this.events.push({
            timestamp: new Date(),
            message: message,
            eventName: (message as any).fields?.eventName || `stream-${(message as any).collection}`,
            args: (message as any).fields?.args || (message as any).fields
          });
        }
        break;

      default:
        // Capture any unknown message types that might contain events
        // Check if it has stream-notify-user characteristics or any notification patterns
        if (message.collection === 'stream-notify-user' || 
            (message.fields && message.fields.eventName) ||
            (message as any).collection?.includes('notify') ||
            (message as any).stream ||
            (message as any).eventName) {
          this.events.push({
            timestamp: new Date(),
            message: message,
            eventName: message.fields?.eventName || (message as any).eventName || `unknown-${message.msg}`,
            args: message.fields?.args || (message as any).args || message
          });
        }
        break;
    }
  }

  /**
   * Send a DDP message via WebSocket (wrapped in SockJS format)
   */
  private sendDDPMessage(message: DDPMessage): string {
    if (!this.isConnected || !this.ws) {
      throw new Error('WebSocket is not connected');
    }

    if (message.msg !== 'pong' && !message.id) {
      message.id = String(this.messageId++);
    }

    const messageStr = JSON.stringify(message);
    // SockJS format: wrap in array notation
    const sockJsMessage = `[${JSON.stringify(messageStr)}]`;
    
    this.ws.send(sockJsMessage);
    
    return message.id || '';
  }

  /**
   * Login with username and password
   */
  async login(username: string, password: string): Promise<LoginResult> {
    return new Promise((resolve, reject) => {
      // Create SHA256 hash of password
      const passwordDigest = crypto.createHash('sha256').update(password).digest('hex');
      
      const messageId = this.sendDDPMessage({
        msg: 'method',
        method: 'login',
        params: [{
          user: { username },
          password: {
            digest: passwordDigest,
            algorithm: 'sha-256'
          }
        }]
      });

      // Set timeout for login with more detailed error
      const timeout = setTimeout(() => {
        this.messageHandlers.delete(messageId);
        console.error(`Login timeout for user ${username} - no response received within 30s`);
        reject(new Error(`Login timeout for user ${username}`));
      }, 30000); // Increased timeout to 30 seconds

      this.messageHandlers.set(messageId, (response: DDPMessage) => {
        clearTimeout(timeout);
        console.debug(`Login response received for ${username}`);
        
        if (response.error) {
          console.error('Login failed:', response.error);
          reject(new Error(response.error.reason || response.error.message || 'Login failed'));
        } else if (response.result) {
          this.isAuthenticated = true;
          this.userId = response.result.id;
          console.debug(`Login successful for ${username}, userId: ${response.result.id}`);
          resolve(response.result as LoginResult);
        } else {
          console.error('Invalid login response:', response);
          reject(new Error('Invalid login response'));
        }
      });
    });
  }

  /**
   * Subscribe to user notifications
   */
  async subscribeToUserNotifications(): Promise<{ 
    roomsChangedId: string; 
    notificationId: string; 
    subscriptionsChangedId: string; 
  }> {
    if (!this.isAuthenticated || !this.userId) {
      throw new Error('Must be authenticated to subscribe to notifications');
    }

    // Subscribe to rooms-changed events
    const roomsChangedId = this.sendDDPMessage({
      msg: 'sub',
      name: 'stream-notify-user',
      params: [`${this.userId}/rooms-changed`, false]
    });

    // Subscribe to notification events
    const notificationId = this.sendDDPMessage({
      msg: 'sub',
      name: 'stream-notify-user',
      params: [`${this.userId}/notification`, false]
    });

    // Subscribe to subscription changes
    const subscriptionsChangedId = this.sendDDPMessage({
      msg: 'sub',
      name: 'stream-notify-user', 
      params: [`${this.userId}/subscriptions-changed`, false]
    });

    // IMPORTANT: Subscribe to message events that might be key for notifications
    // This could be key for receiving message events when messages are sent
    const messageId = this.sendDDPMessage({
      msg: 'sub',
      name: 'stream-notify-user',
      params: [`${this.userId}/message`, false]
    });

    // Subscribe to user presence changes that might trigger notifications
    const webrtcId = this.sendDDPMessage({
      msg: 'sub',
      name: 'stream-notify-user',
      params: [`${this.userId}/webrtc`, false]
    });

    this.subscriptions.set('rooms-changed', roomsChangedId);
    this.subscriptions.set('notification', notificationId);
    this.subscriptions.set('subscriptions-changed', subscriptionsChangedId);
    this.subscriptions.set('message', messageId);
    this.subscriptions.set('webrtc', webrtcId);

    
    // Wait a bit for subscription confirmation
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    return { roomsChangedId, notificationId, subscriptionsChangedId };
  }

  /**
   * Subscribe to specific room events (all 4 subscription types as documented)
   */
  async subscribeToRoomEvents(roomId: string): Promise<string> {
    if (!this.isAuthenticated || !this.userId) {
      throw new Error('Must be authenticated to subscribe to room events');
    }

    // Subscribe to all room-related streams as documented in our analysis

    // 1. Subscribe to room message events
    const roomMessageId = this.sendDDPMessage({
      msg: 'sub',
      name: 'stream-room-messages',
      params: [roomId, false]
    });

    // 2. Subscribe to room deletion notifications
    const deleteNotifyId = this.sendDDPMessage({
      msg: 'sub',
      name: 'stream-notify-room',
      params: [`${roomId}/deleteMessage`, false]
    });

    // 3. Subscribe to room typing indicators
    const typingNotifyId = this.sendDDPMessage({
      msg: 'sub',
      name: 'stream-notify-room',
      params: [`${roomId}/typing`, false]
    });

    // 4. Subscribe to room user activity
    const activityNotifyId = this.sendDDPMessage({
      msg: 'sub',
      name: 'stream-notify-room',
      params: [`${roomId}/user-activity`, false]
    });

    // Store all subscription IDs
    this.subscriptions.set(`room-messages-${roomId}`, roomMessageId);
    this.subscriptions.set(`room-delete-${roomId}`, deleteNotifyId);
    this.subscriptions.set(`room-typing-${roomId}`, typingNotifyId);
    this.subscriptions.set(`room-activity-${roomId}`, activityNotifyId);
    

    return roomMessageId; // Return the main one for compatibility
  }

  /**
   * Send a message to a channel using Meteor method via DDP
   * This should trigger WebSocket notifications properly
   */
  async sendMessageToChannel(roomId: string, message: string): Promise<any> {
    if (!this.isAuthenticated) {
      throw new Error('Must be authenticated to send messages');
    }

    return new Promise((resolve, reject) => {
      
      const messageId = this.sendDDPMessage({
        msg: 'method',
        method: 'sendMessage',
        params: [{
          rid: roomId,
          msg: message
        }]
      });

      const timeout = setTimeout(() => {
        this.messageHandlers.delete(messageId);
        reject(new Error('Send message timeout'));
      }, 10000);

      this.messageHandlers.set(messageId, (response: DDPMessage) => {
        clearTimeout(timeout);
        
        if (response.error) {
          console.error('❌ DDP message send failed:', response.error);
          reject(new Error(response.error.reason || 'Failed to send message'));
        } else {
          resolve(response.result);
        }
      });
    });
  }

  /**
   * Get received events
   */
  getEvents(): WebSocketEvent[] {
    return this.events;
  }

  /**
   * Clear events
   */
  clearEvents(): void {
    this.events = [];
  }

  /**
   * Wait for specific event
   */
  async waitForEvent(eventPattern: string, timeout: number = 5000): Promise<WebSocketEvent> {
    const startTime = Date.now();
    
    return new Promise((resolve, reject) => {
      const checkForEvent = () => {
        const event = this.events.find(e => 
          e.eventName && e.eventName.includes(eventPattern)
        );
        
        if (event) {
          resolve(event);
        } else if (Date.now() - startTime > timeout) {
          reject(new Error(`Timeout waiting for event: ${eventPattern}`));
        } else {
          setTimeout(checkForEvent, 100);
        }
      };
      
      checkForEvent();
    });
  }

  /**
   * Disconnect from WebSocket with proper cleanup
   */
  disconnect(): void {
    if (this.ws) {
      try {
        // Only send close frame if connection is still active
        if (this.isConnected && this.ws.readyState === this.ws.OPEN) {
          // Send proper SockJS close frame format: c[code,"reason"]
          this.ws.send('c[3000,"Client disconnecting"]');
        }
      } catch (error) {
        console.warn('Could not send SockJS close frame:', (error as Error).message);
      }
      
      try {
        // Close the WebSocket connection
        this.ws.close();
      } catch (error) {
        console.warn('Error closing WebSocket:', (error as Error).message);
      }
      
      // Clean up state
      this.ws = null;
    }
    
    // Always reset state regardless of WebSocket status
    this.isConnected = false;
    this.isAuthenticated = false;
    this.userId = null;
    this.sessionId = null;
  }

  /**
   * Disconnect with custom close code and reason
   */
  disconnectWithReason(code: number = 1000, reason: string = "Normal closure"): void {
    if (this.ws) {
      try {
        // Only send close frame if connection is still active
        if (this.isConnected && this.ws.readyState === this.ws.OPEN) {
          // Send proper SockJS close frame format: c[code,"reason"]
          this.ws.send(`c[${code},"${reason}"]`);
        }
      } catch (error) {
        console.warn('Could not send SockJS close frame:', (error as Error).message);
      }
      
      try {
        // Close the WebSocket connection
        this.ws.close();
      } catch (error) {
        console.warn('Error closing WebSocket:', (error as Error).message);
      }
      
      // Clean up state
      this.ws = null;
    }
    
    // Always reset state regardless of WebSocket status
    this.isConnected = false;
    this.isAuthenticated = false;
    this.userId = null;
    this.sessionId = null;
  }

  /**
   * Get connection status
   */
  getConnectionStatus(): {
    isConnected: boolean;
    isAuthenticated: boolean;
    userId: string | null;
    sessionId: string | null;
  } {
    return {
      isConnected: this.isConnected,
      isAuthenticated: this.isAuthenticated,
      userId: this.userId,
      sessionId: this.sessionId
    };
  }

  /**
   * Send heartbeat (for keeping connection alive)
   */
  sendHeartbeat(): void {
    if (this.ws && this.isConnected) {
      this.ws.send('["heartbeat"]');
    }
  }
}