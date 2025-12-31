import axios, { AxiosInstance } from 'axios';
import * as crypto from 'crypto';

interface LoginResponse {
  status: string;
  data: {
    userId: string;
    authToken: string;
    me: {
      _id: string;
      username: string;
      name: string;
      emails: Array<{ address: string; verified: boolean }>;
    };
  };
}

interface SendMessageResponse {
  success: boolean;
  message: {
    _id: string;
    rid: string;
    msg: string;
    ts: { $date: number };
    u: {
      _id: string;
      username: string;
      name?: string;
    };
    _updatedAt: { $date: number };
  };
}

interface RoomInfo {
  _id: string;
  name: string;
  t: string;
  usernames: string[];
}

interface ChannelJoinResponse {
  channel?: RoomInfo;
  group?: RoomInfo;
  success: boolean;
}

/**
 * Rocket.Chat REST API Client for authentication and messaging
 */
export class RocketChatAPIClient {
  private axios: AxiosInstance;
  private authToken: string | null = null;
  private userId: string | null = null;
  private username: string | null = null;

  constructor(private baseUrl: string = 'http://localhost:3000') {
    this.axios = axios.create({
      baseURL: `${baseUrl}/api/v1`,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  /**
   * Login via REST API
   */
  async login(username: string, password: string): Promise<LoginResponse> {
    try {
      const response = await this.axios.post<LoginResponse>('/login', {
        user: username,
        password: password,
      });

      if (response.data.status === 'success') {
        this.authToken = response.data.data.authToken;
        this.userId = response.data.data.userId;
        this.username = username;

        // Set auth headers for future requests
        (this.axios.defaults.headers as any)['X-Auth-Token'] = this.authToken;
        (this.axios.defaults.headers as any)['X-User-Id'] = this.userId;

      }
      
      return response.data;
    } catch (error: any) {
      throw error;
    }
  }

  /**
   * Send message using method.call API (similar to DDP method)
   */
  async sendMessageViaMethodCall(roomId: string, message: string): Promise<any> {
    if (!this.authToken || !this.userId) {
      throw new Error('Must be authenticated to send messages');
    }

    try {
      // Use the method.call endpoint that mimics DDP methods
      // Try the standard method.call format used by Rocket.Chat
      const response = await this.axios.post('/api/v1/method.call/sendMessage', {
        message: JSON.stringify({
          rid: roomId,
          msg: message,
        }),
        id: `method-call-${Date.now()}` // Add ID for method call
      });

      return response.data;
    } catch (error: any) {
      throw error;
    }
  }

  /**
   * Send message using REST API endpoint
   */
  async sendMessage(roomId: string, message: string): Promise<SendMessageResponse> {
    if (!this.authToken || !this.userId) {
      throw new Error('Must be authenticated to send messages');
    }

    try {
      const response = await this.axios.post<SendMessageResponse>('/chat.sendMessage', {
        message: {
          rid: roomId,
          msg: message,
        },
      });

      return response.data;
    } catch (error: any) {
      console.error('❌ Failed to send message:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Join a channel
   */
  async joinChannel(roomName: string): Promise<ChannelJoinResponse> {
    if (!this.authToken || !this.userId) {
      throw new Error('Must be authenticated to join channels');
    }

    try {
      const response = await this.axios.post<ChannelJoinResponse>('/channels.join', {
        roomId: roomName,
      });

      if (!response.data.success) {
        // Try with roomName instead
        const responseByName = await this.axios.post<ChannelJoinResponse>('/channels.join', {
          roomName: roomName,
        });
        return responseByName.data;
      }

      return response.data;
    } catch (error: any) {
      // Channel might already be joined, try to get info
      if (error.response?.data?.errorType === 'error-user-already-in-room') {
        return { success: true } as ChannelJoinResponse;
      }
      console.error('❌ Failed to join channel:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Get channel/room ID by name
   */
  async getRoomId(roomName: string): Promise<string> {
    if (!this.authToken || !this.userId) {
      throw new Error('Must be authenticated to get room info');
    }

    try {
      // Try channels.info first
      try {
        const response = await this.axios.get('/channels.info', {
          params: { roomName },
        });
        return response.data.channel._id;
      } catch {
        // Try groups.info if it's a private group
        try {
          const response = await this.axios.get('/groups.info', {
            params: { roomName },
          });
          return response.data.group._id;
        } catch {
          // Try rooms.info as last resort
          const response = await this.axios.get('/rooms.info', {
            params: { roomName },
          });
          return response.data.room._id;
        }
      }
    } catch (error: any) {
      console.error(`❌ Failed to get room ID for ${roomName}:`, error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Mark channel as read (simulate viewing)
   */
  async markChannelAsRead(roomId: string): Promise<any> {
    if (!this.authToken || !this.userId) {
      throw new Error('Must be authenticated to mark as read');
    }

    try {
      const response = await this.axios.post('/subscriptions.read', {
        rid: roomId,
      });
      return response.data;
    } catch (error: any) {
      console.error('❌ Failed to mark channel as read:', error.response?.data || error.message);
      throw error;
    }
  }

  /**
   * Logout
   */
  async logout(): Promise<void> {
    if (!this.authToken || !this.userId) {
      return;
    }

    try {
      await this.axios.post('/logout');
    } catch (error: any) {
      console.error('❌ Logout failed:', error.response?.data || error.message);
    } finally {
      this.authToken = null;
      this.userId = null;
      this.username = null;
      delete (this.axios.defaults.headers as any)['X-Auth-Token'];
      delete (this.axios.defaults.headers as any)['X-User-Id'];
    }
  }

  /**
   * Get authentication status
   */
  getAuthStatus(): {
    isAuthenticated: boolean;
    userId: string | null;
    username: string | null;
    authToken: string | null;
  } {
    return {
      isAuthenticated: !!this.authToken,
      userId: this.userId,
      username: this.username,
      authToken: this.authToken,
    };
  }

  /**
   * Get me (current user info)
   */
  async getMe(): Promise<any> {
    if (!this.authToken || !this.userId) {
      throw new Error('Must be authenticated');
    }

    try {
      const response = await this.axios.get('/me');
      return response.data;
    } catch (error: any) {
      console.error('❌ Failed to get user info:', error.response?.data || error.message);
      throw error;
    }
  }
}