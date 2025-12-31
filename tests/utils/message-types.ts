import { RocketChatWebSocketClient } from '../../helpers/rocketchat-websocket-client';
import { RocketChatAPIClient } from '../../helpers/rocketchat-api-client';

export interface MessageAction {
  type: 'simple' | 'mention' | 'attachment' | 'reaction' | 'reply';
  content: string;
  targetUser?: string;        // for mentions
  attachmentType?: 'image' | 'file';  // for attachments
  replyToMessageId?: string;  // for replies
  emoji?: string;             // for reactions
}

export type MessageMethod = 'websocket' | 'api' | 'meteor-method';

export class MessageSender {
  constructor(
    private wsClient: RocketChatWebSocketClient,
    private apiClient: RocketChatAPIClient,
    private roomId: string
  ) {}

  async sendMessage(
    action: MessageAction, 
    method: MessageMethod = 'api'
  ): Promise<void> {
    const messageContent = this.buildMessageContent(action);
    
    console.log(`📤 Sending ${action.type} message via ${method}: "${messageContent}"`);
    
    switch (method) {
      case 'websocket':
        await this.wsClient.sendMessageToChannel(this.roomId, messageContent);
        break;
      case 'api':
        await this.apiClient.sendMessage(this.roomId, messageContent);
        break;
      case 'meteor-method':
        await this.apiClient.sendMessageViaMethodCall(this.roomId, messageContent);
        break;
      default:
        throw new Error(`Unknown message method: ${method}`);
    }
  }

  private buildMessageContent(action: MessageAction): string {
    switch (action.type) {
      case 'simple':
        return action.content;
        
      case 'mention':
        if (!action.targetUser) {
          throw new Error('targetUser is required for mention messages');
        }
        return `@${action.targetUser} ${action.content}`;
        
      case 'attachment':
        if (!action.attachmentType) {
          throw new Error('attachmentType is required for attachment messages');
        }
        // In a real implementation, this would handle actual file uploads
        // For testing purposes, we simulate with text indicating attachment type
        return `${action.content} [${action.attachmentType.toUpperCase()}_ATTACHMENT]`;
        
      case 'reaction':
        const emoji = action.emoji || '😊';
        return `${action.content} ${emoji}`;
        
      case 'reply':
        if (!action.replyToMessageId) {
          throw new Error('replyToMessageId is required for reply messages');
        }
        // In a real implementation, this would use the proper reply API
        // For testing purposes, we simulate with text indicating it's a reply
        return `[REPLY_TO:${action.replyToMessageId}] ${action.content}`;
        
      default:
        throw new Error(`Unknown message type: ${action.type}`);
    }
  }

  // Helper methods for creating specific message types quickly
  static createSimpleMessage(content: string): MessageAction {
    return { type: 'simple', content };
  }

  static createMentionMessage(content: string, targetUser: string): MessageAction {
    return { type: 'mention', content, targetUser };
  }

  static createAttachmentMessage(content: string, attachmentType: 'image' | 'file'): MessageAction {
    return { type: 'attachment', content, attachmentType };
  }

  static createReactionMessage(content: string, emoji?: string): MessageAction {
    return { type: 'reaction', content, emoji };
  }

  static createReplyMessage(content: string, replyToMessageId: string): MessageAction {
    return { type: 'reply', content, replyToMessageId };
  }
}

// Predefined common message scenarios
export const CommonMessageScenarios = {
  // Simple messages
  simpleGreeting: MessageSender.createSimpleMessage('Hello everyone!'),
  simpleQuestion: MessageSender.createSimpleMessage('How is everyone doing?'),
  simpleLongMessage: MessageSender.createSimpleMessage('This is a longer message to test how the system handles messages with more content and multiple words in them.'),

  // Mention messages  
  mentionUser: (targetUser: string) => MessageSender.createMentionMessage('Can you help me with this?', targetUser),
  mentionUrgent: (targetUser: string) => MessageSender.createMentionMessage('URGENT: Please check this immediately!', targetUser),
  mentionQuestion: (targetUser: string) => MessageSender.createMentionMessage('What do you think about this proposal?', targetUser),

  // Attachment messages
  imageShare: MessageSender.createAttachmentMessage('Check out this screenshot', 'image'),
  fileShare: MessageSender.createAttachmentMessage('Here is the document you requested', 'file'),
  imageWithContext: MessageSender.createAttachmentMessage('Progress update with visual proof', 'image'),

  // Reaction messages
  happyMessage: MessageSender.createReactionMessage('Great job everyone!', '🎉'),
  sadMessage: MessageSender.createReactionMessage('Sorry to hear about that', '😢'),
  thumbsUp: MessageSender.createReactionMessage('Looks good to me', '👍'),

  // Reply messages (would need actual message IDs in real use)
  replyAgreement: (messageId: string) => MessageSender.createReplyMessage('I completely agree with this', messageId),
  replyQuestion: (messageId: string) => MessageSender.createReplyMessage('Can you elaborate on that point?', messageId),
  replyThanks: (messageId: string) => MessageSender.createReplyMessage('Thanks for sharing this!', messageId),
};

// Message method comparison utilities
export class MessageMethodComparator {
  static getAllMethods(): MessageMethod[] {
    return ['websocket', 'api', 'meteor-method'];
  }

  static getExpectedDelay(method: MessageMethod): number {
    switch (method) {
      case 'websocket': return 500;      // Very fast
      case 'meteor-method': return 1000; // Fast
      case 'api': return 3000;           // Slower due to changestream
      default: return 2000;
    }
  }

  static getMethodDescription(method: MessageMethod): string {
    switch (method) {
      case 'websocket': 
        return 'Direct WebSocket DDP method call - immediate event propagation';
      case 'meteor-method':
        return 'HTTP Meteor method call - near-immediate event propagation';
      case 'api':
        return 'REST API call - events triggered via changestream watchers';
      default:
        return 'Unknown method';
    }
  }
}