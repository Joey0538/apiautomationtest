# WebSocket, SockJS, and DDP Protocol Stack Explained

## Table of Contents
- [Overview](#overview)
- [Protocol Layers](#protocol-layers)
- [How They Work Together](#how-they-work-together)
- [Rocket.Chat Implementation](#rocketchat-implementation)
- [Message Flow Examples](#message-flow-examples)
- [Testing the Stack](#testing-the-stack)

## Overview

Rocket.Chat uses a multi-layered protocol stack for real-time communication. This document explains how WebSocket, SockJS, and DDP work together to enable real-time messaging.

## Protocol Layers

### Layer 1: WebSocket Protocol (Transport Layer)

WebSocket is a **network protocol** defined by RFC 6455 that provides full-duplex communication channels over a single TCP connection.

**Key Features:**
- Persistent connection (unlike HTTP request/response)
- Bidirectional communication
- Low latency
- Less overhead than HTTP polling

**Connection Process:**
```
1. Client sends HTTP request with Upgrade header
2. Server responds with HTTP 101 Switching Protocols
3. Connection upgrades from HTTP to WebSocket
4. Both parties can now send messages at any time
```

**URL Format:**
```
ws://localhost:3000/path    # Unencrypted
wss://localhost:3000/path   # Encrypted (TLS/SSL)
```

### Layer 2: SockJS Library (Compatibility Layer)

SockJS is a **JavaScript library** (NOT a protocol) that provides WebSocket-like functionality with automatic fallbacks for older browsers.

**Purpose:**
- Provides WebSocket abstraction
- Automatic fallback mechanisms
- Cross-browser compatibility
- Connection resilience

**Fallback Transport Methods:**
1. WebSocket (preferred)
2. HTTP Streaming
3. HTTP Long Polling
4. JSONP Polling

**SockJS Message Format:**
```javascript
// Opening handshake
"o"                    // Connection opened

// Regular messages (wrapped in array)
a["message1","message2"]  // Array of messages

// Heartbeat
"h"                    // Keep-alive signal

// Close
c[3000,"Go away!"]     // Close with code and reason
```

**SockJS URL Structure:**
```
http://localhost:3000/sockjs/{server_id}/{session_id}/{transport}

Example:
http://localhost:3000/sockjs/043/ps4t3pxu/websocket
                              ↑    ↑        ↑
                          server session transport
```

### Layer 3: DDP Protocol (Application Layer)

DDP (Distributed Data Protocol) is Meteor's **application-level protocol** for real-time data synchronization.

**Purpose:**
- Remote Procedure Calls (RPC)
- Pub/Sub messaging
- Real-time data synchronization
- Optimistic UI updates

**DDP Message Types:**

#### Connection Messages
```javascript
// Client → Server: Establish connection
{
  "msg": "connect",
  "version": "1",
  "support": ["1", "pre2", "pre1"]
}

// Server → Client: Connection established
{
  "msg": "connected",
  "session": "unique-session-id"
}
```

#### Method Calls (RPC)
```javascript
// Client → Server: Call method
{
  "msg": "method",
  "method": "sendMessage",
  "params": [{"rid": "room-id", "msg": "Hello"}],
  "id": "unique-id"
}

// Server → Client: Method result
{
  "msg": "result",
  "id": "unique-id",
  "result": {"success": true}
}
```

#### Subscriptions (Pub/Sub)
```javascript
// Client → Server: Subscribe
{
  "msg": "sub",
  "name": "stream-notify-user",
  "params": ["userId/notification", false],
  "id": "sub-id"
}

// Server → Client: Subscription ready
{
  "msg": "ready",
  "subs": ["sub-id"]
}

// Server → Client: Data changed
{
  "msg": "changed",
  "collection": "stream-notify-user",
  "id": "id",
  "fields": {
    "eventName": "userId/notification",
    "args": [{"title": "New Message", "text": "Hello!"}]
  }
}
```

## How They Work Together

```
┌─────────────────────────────────────┐
│         Your Application            │
│  (Rocket.Chat Client/Test Suite)    │
├─────────────────────────────────────┤
│          DDP Protocol               │
│  (Application-level messaging)      │
│  • login, sendMessage, subscribe    │
├─────────────────────────────────────┤
│         SockJS Library              │
│  (Compatibility & fallback layer)   │
│  • Wraps messages in SockJS format  │
│  • Handles connection resilience    │
├─────────────────────────────────────┤
│       WebSocket Protocol            │
│  (Network transport protocol)       │
│  • Maintains persistent connection  │
│  • Sends/receives raw frames        │
├─────────────────────────────────────┤
│           TCP/IP                    │
│  (Internet protocol suite)          │
└─────────────────────────────────────┘
```

## Rocket.Chat Implementation

### Connection Flow

1. **WebSocket Connection**
   ```
   ws://localhost:3000/sockjs/[server]/[session]/websocket
   ```

2. **SockJS Handshake**
   ```
   → Open WebSocket connection
   ← "o" (connection opened)
   ```

3. **DDP Connection**
   ```
   → {"msg": "connect", "version": "1"}
   ← {"msg": "connected", "session": "xxx"}
   ```

4. **Authentication**
   ```
   → {"msg": "method", "method": "login", "params": [...]}
   ← {"msg": "result", "id": "1", "result": {"id": "userId"}}
   ```

5. **Subscribe to Events**
   ```
   → {"msg": "sub", "name": "stream-notify-user", "params": [...]}
   ← {"msg": "ready", "subs": ["1"]}
   ```

6. **Receive Real-time Updates**
   ```
   ← {"msg": "changed", "collection": "stream-notify-user", ...}
   ```

### Event Types in Rocket.Chat

#### User Notification Events
- `userId/notification` - Push notifications
- `userId/rooms-changed` - Room updates
- `userId/subscriptions-changed` - Subscription updates
- `userId/message` - Direct messages
- `userId/otr` - OTR messages

#### Room Events
- `roomId/typing` - User typing indicators
- `roomId/delete-message` - Message deletions
- `roomId/user-activity` - User presence

## Message Flow Examples

### Example 1: Sending a Message

```javascript
// 1. Client sends message via DDP
Client → Server (via WebSocket):
  SockJS: ["{"msg":"method","method":"sendMessage","params":[{"rid":"room1","msg":"Hello"}],"id":"1"}"]
  
// 2. Server processes and broadcasts
Server → All Clients in Room:
  SockJS: a["{"msg":"changed","collection":"stream-room-messages","fields":{...}}"]
  
// 3. Server sends notifications
Server → Other Users:
  SockJS: a["{"msg":"changed","collection":"stream-notify-user","fields":{"eventName":"userId/notification"}}"]
```

### Example 2: User Status Change

```javascript
// User goes online
Client → Server:
  ["{"msg":"method","method":"UserPresence:online","id":"2"}"]
  
// Server notifies subscribers
Server → Subscribers:
  a["{"msg":"changed","collection":"stream-notify-logged","fields":{"eventName":"user-status"}}"]
```

## Testing the Stack

### 1. Raw WebSocket Test
```javascript
// Pure WebSocket (won't work with Rocket.Chat directly)
const ws = new WebSocket('ws://localhost:3000');
ws.send('Hello'); // Direct message
```

### 2. SockJS Test
```javascript
// SockJS handles compatibility
const sock = new SockJS('http://localhost:3000/sockjs');
sock.onopen = () => {
  sock.send(JSON.stringify({msg: 'connect'}));
};
```

### 3. Our Implementation
```javascript
// Combined WebSocket + SockJS + DDP
const client = new RocketChatWebSocketClient();
await client.connect();      // WebSocket + SockJS handshake
await client.login();         // DDP authentication
await client.subscribe();     // DDP subscription
```

## Common Message Patterns

### Pattern 1: Request-Response (RPC)
```
Client: {"msg": "method", "id": "1", ...}
Server: {"msg": "result", "id": "1", ...}
```

### Pattern 2: Publish-Subscribe
```
Client: {"msg": "sub", "name": "stream", ...}
Server: {"msg": "changed", "collection": "stream", ...}
Server: {"msg": "changed", "collection": "stream", ...}
```

### Pattern 3: Fire-and-Forget
```
Client: {"msg": "method", "method": "markAsRead", ...}
// No response expected
```

## Debugging Tips

### 1. Chrome DevTools
- Open Network tab
- Filter by "WS" to see WebSocket connections
- Click on connection to see frames
- Green ↑ = Sent, Red ↓ = Received

### 2. Message Inspection
```javascript
// In our client
client.on('message', (data) => {
  console.log('Raw:', data);           // SockJS format
  console.log('DDP:', JSON.parse(data)); // DDP message
});
```

### 3. Connection States
```javascript
// Check connection status
{
  isConnected: true,      // WebSocket connected
  isAuthenticated: true,  // DDP authenticated
  sessionId: "xxx",       // DDP session
  userId: "yyy"          // Logged in user
}
```

## Comparison with Other Stacks

| Stack | Transport | Compatibility | Protocol |
|-------|-----------|---------------|----------|
| Rocket.Chat | WebSocket | SockJS | DDP |
| Socket.IO | WebSocket | Engine.IO | Socket.IO Protocol |
| SignalR | WebSocket | Built-in fallbacks | SignalR Protocol |
| GraphQL Subscriptions | WebSocket | None | GraphQL |
| Plain WebSocket | WebSocket | None | Custom |

## Key Takeaways

1. **WebSocket** is the actual network protocol (like HTTP)
2. **SockJS** is a library that ensures WebSocket works everywhere
3. **DDP** defines what the messages mean and how to sync data
4. They work in **layers**, not as alternatives
5. Each layer has a specific responsibility in the stack

## Further Reading

- [WebSocket RFC 6455](https://tools.ietf.org/html/rfc6455)
- [SockJS Protocol](https://github.com/sockjs/sockjs-protocol)
- [DDP Specification](https://github.com/meteor/meteor/blob/devel/packages/ddp/DDP.md)
- [Rocket.Chat Developer Docs](https://developer.rocket.chat/)