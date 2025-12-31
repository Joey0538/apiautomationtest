# Message Sending Methods and WebSocket Events Guide

This guide explains the different methods for sending messages in Rocket.Chat and the WebSocket events they trigger.

## 📤 Message Sending Methods Overview

| Method | Transport | Endpoint/Protocol | WebSocket Events | Use Case |
|--------|-----------|-------------------|------------------|----------|
| **WebSocket Direct** | WebSocket | DDP `sendMessage` method | ✅ Immediate | Real-time chat clients |
| **REST API** | HTTP | `/api/v1/chat.sendMessage` | ✅ Via changestream | External integrations |
| **Meteor Method** | HTTP | `/api/v1/method.call/sendMessage` | ✅ Near immediate | Hybrid applications |

## 🔌 Method 1: WebSocket Direct Message

### **SockJS + DDP Protocol Implementation**

Rocket.Chat uses SockJS protocol with DDP (Distributed Data Protocol) for WebSocket communication:

```
Browser WebSocket → SockJS Transport → DDP Application Protocol → Rocket.Chat Server
```

### **Implementation**
```typescript
// Using the WebSocket client
await user1WSClient.sendMessageToChannel(roomId, "Hello World!");
```

### **SockJS Frame Sequence**
```
1. SockJS Message Frame: a["DDP_MESSAGE_JSON"]
2. DDP Method Call inside SockJS frame
3. Server processes DDP method
4. Server responds with SockJS message frame containing DDP result
```

### **Actual SockJS Frame**
```
// SockJS message frame format: a[...] 
a["{\"msg\":\"method\",\"method\":\"sendMessage\",\"id\":\"1\",\"params\":[{\"rid\":\"roomId\",\"msg\":\"Hello World!\"}]}"]
```

### **DDP Protocol Details**
```json
// DDP message inside SockJS frame
{
  "msg": "method",
  "method": "sendMessage", 
  "id": "unique-method-id",
  "params": [{
    "rid": "roomId",
    "msg": "Hello World!"
  }]
}

// DDP Response inside SockJS frame
{
  "msg": "result",
  "id": "unique-method-id", 
  "result": {
    "_id": "messageId",
    "rid": "roomId",
    "msg": "Hello World!",
    "ts": "2023-12-31T12:00:00.000Z",
    "u": {
      "_id": "userId",
      "username": "sender"
    }
  }
}
```

### **SockJS Protocol Reference**

| Frame Type | Format | Purpose | Example |
|------------|--------|---------|---------|
| **Open** | `o` | Connection established | `o` |
| **Heartbeat** | `h` | Keep-alive | `h` |
| **Message** | `a[...]` | JSON messages array | `a["DDP_JSON"]` |
| **Close** | `c[code,"reason"]` | Connection close | `c[3000,"Bye"]` |

### **WebSocket Events Triggered**

#### **For Room Subscribers:**
```json
{
  "msg": "changed",
  "collection": "stream-room-messages", 
  "id": "subscriptionId",
  "fields": {
    "eventName": "roomId",
    "args": [
      {
        "_id": "messageId",
        "rid": "roomId", 
        "msg": "Hello World!",
        "ts": "2023-12-31T12:00:00.000Z",
        "u": {
          "_id": "userId",
          "username": "sender"
        }
      }
    ]
  }
}
```

#### **For User Notifications:**
See [WebSocket Event Behavior](websocket-event-behavior.md) for detailed user notification patterns.

### **Characteristics**
- ⚡ **Latency**: Immediate (0-10ms)
- 🔄 **Real-time**: Direct WebSocket event propagation
- 💪 **Reliability**: Persistent connection required
- 🎯 **Use Case**: Chat clients, real-time applications

---

## 🌐 Method 2: REST API Message

### **Implementation**
```typescript
// Using the API client  
const response = await user1APIClient.sendMessage(roomId, "Hello World!");
```

### **HTTP Request Details**
```http
POST /api/v1/chat.sendMessage
Content-Type: application/json
X-Auth-Token: userAuthToken
X-User-Id: userId

{
  "message": {
    "rid": "roomId",
    "msg": "Hello World!"
  }
}
```

### **HTTP Response**
```json
{
  "success": true,
  "message": {
    "_id": "messageId",
    "rid": "roomId", 
    "msg": "Hello World!",
    "ts": "2023-12-31T12:00:00.000Z",
    "u": {
      "_id": "userId", 
      "username": "sender"
    }
  }
}
```

### **WebSocket Events Triggered**

The REST API triggers WebSocket events through **changestream watchers**:

```
REST API Call → Database Write → Changestream Detection → WebSocket Event Broadcasting
```

#### **Event Pattern**: Same as WebSocket Direct
- Same event structure as WebSocket direct messages
- Same user notification patterns based on viewing state
- Events triggered by `modules.watcher` changestream monitoring

### **Characteristics**
- ⏱️ **Latency**: 100-500ms delay for WebSocket events
- 🔄 **Real-time**: Events triggered via changestream watchers
- 🛡️ **Reliability**: HTTP request/response pattern
- 🎯 **Use Case**: External integrations, bots, webhooks

---

## ⚙️ Method 3: Meteor Method Call

### **Implementation**
```typescript
// Using the API client
await user1APIClient.sendMessageViaMethodCall(roomId, "Hello World!");
```

### **HTTP Request Details**
```http
POST /api/v1/method.call/sendMessage
Content-Type: application/json  
X-Auth-Token: userAuthToken
X-User-Id: userId

{
  "message": "{\"rid\":\"roomId\",\"msg\":\"Hello World!\"}"
}
```

### **Protocol Flow**
```
HTTP Request → Meteor Method Router → DDP Method Execution → SockJS Frame Broadcasting
```

### **Internal SockJS Event Generation**

The Meteor method call internally generates SockJS frames for WebSocket subscribers:

```
1. HTTP method call received
2. Server executes DDP sendMessage method
3. Server generates SockJS message frames: a["DDP_EVENT_JSON"]  
4. Frames broadcast to WebSocket subscribers
5. HTTP response sent back to caller
```

### **Generated SockJS Frames**
```
// Frame sent to WebSocket subscribers
a["{\"msg\":\"changed\",\"collection\":\"stream-room-messages\",\"id\":\"sub1\",\"fields\":{...}}"]
```

### **WebSocket Events Triggered**

This method mimics the DDP `sendMessage` method over HTTP:

```
HTTP Method Call → DDP Method Execution → SockJS Frame Broadcasting → WebSocket Event Broadcasting
```

#### **Event Pattern**: Same as WebSocket Direct
- Immediate event triggering (similar to WebSocket direct)
- Same event structure and user notification patterns
- No changestream delay

### **Characteristics**
- ⚡ **Latency**: Near immediate (10-50ms)
- 🔄 **Real-time**: Direct method execution like WebSocket
- 🛡️ **Reliability**: HTTP request with WebSocket-like behavior
- 🎯 **Use Case**: Hybrid apps that need HTTP with real-time performance

---

## 🔌 SockJS Protocol Deep Dive

### **Complete SockJS Frame Reference**

| Frame | Format | Description | When Used |
|-------|--------|-------------|-----------|
| **Open** | `o` | Connection established | Initial handshake complete |
| **Heartbeat** | `h` | Keep-alive ping | Periodic connection maintenance |
| **Message Array** | `a["msg1","msg2"]` | Multiple JSON messages | Batched DDP messages |
| **Message Single** | `a["single_msg"]` | Single JSON message | Individual DDP message |
| **Close** | `c[code,"reason"]` | Connection termination | Clean disconnect |

### **SockJS Connection Lifecycle**

```
1. WebSocket Connection Established
   ↓
2. SockJS Handshake: o (open frame)
   ↓  
3. DDP Connect: a["{\"msg\":\"connect\"}"]
   ↓
4. DDP Connected: a["{\"msg\":\"connected\"}"]  
   ↓
5. Message Exchange: a["{\"msg\":\"method\"}"], a["{\"msg\":\"result\"}"]
   ↓
6. Periodic Heartbeats: h
   ↓
7. Clean Disconnect: c[3000,"Client disconnecting"]
```

### **DDP Message Types Over SockJS**

All DDP messages are wrapped in SockJS message frames `a[...]`:

```json
// Connection Messages
a["{\"msg\":\"connect\",\"version\":\"1\",\"support\":[\"1\"]}"]
a["{\"msg\":\"connected\",\"session\":\"session_id\"}"]

// Method Calls  
a["{\"msg\":\"method\",\"method\":\"login\",\"params\":[...]}"]
a["{\"msg\":\"result\",\"id\":\"method_id\",\"result\":{...}}"]

// Subscriptions
a["{\"msg\":\"sub\",\"name\":\"stream-room-messages\",\"params\":[...]}"]
a["{\"msg\":\"ready\",\"subs\":[\"sub_id\"]}"]

// Data Events
a["{\"msg\":\"changed\",\"collection\":\"stream-room-messages\",\"fields\":{...}}"]
a["{\"msg\":\"added\",\"collection\":\"users\",\"id\":\"user_id\",\"fields\":{...}}"]

// Heartbeat (DDP level, different from SockJS heartbeat)
a["{\"msg\":\"ping\",\"id\":\"ping_id\"}"]
a["{\"msg\":\"pong\",\"id\":\"ping_id\"}"]
```

### **Error Frame Handling**

Common SockJS error scenarios:

```
// Invalid JSON in message frame
a["invalid_json"] → Server logs: "Discarding message with invalid JSON"

// Wrong frame type for close
a["close"] → Server logs: "Discarding message with invalid JSON close"  

// Correct close frame
c[3000,"Going away"] → Clean disconnect
```

---

## 📊 Comparative Analysis

### **Event Triggering Timeline**

```
WebSocket Direct:
User sends → [0ms] → WebSocket events triggered

Meteor Method:  
User sends → [10-50ms] → WebSocket events triggered

REST API:
User sends → [100-500ms] → WebSocket events triggered
```

### **Event Content Comparison**

All methods trigger **identical WebSocket events**:

| Event Type | Content | Timing |
|------------|---------|--------|
| `stream-room-messages` | Identical across all methods | Varies by method |
| User notifications | Same patterns based on viewing state | Varies by method |
| `rooms-changed` | Same room update structure | Varies by method |
| `subscriptions-changed` | Same subscription updates | Varies by method |

### **Reliability and Error Handling**

#### **WebSocket Direct**
```typescript
try {
  await wsClient.sendMessageToChannel(roomId, message);
  // Success - events triggered immediately
} catch (error) {
  // Connection lost, authentication failed, etc.
}
```

#### **REST API**
```typescript
try {
  const response = await apiClient.sendMessage(roomId, message);
  if (response.success) {
    // HTTP success - WebSocket events will follow
  }
} catch (error) {
  // HTTP error, authentication failed, etc.
}
```

#### **Meteor Method**
```typescript
try {
  await apiClient.sendMessageViaMethodCall(roomId, message);
  // Success - events triggered near immediately
} catch (error) {
  // HTTP error, method execution failed, etc.
}
```

---

## 🧪 Testing Event Propagation

### **Test Scenario Template**

```typescript
test('Message method event propagation', async ({ 
  user1WSClient, 
  user2WSClient, 
  user1APIClient,
  testChannelId 
}) => {
  // Setup
  await user1WSClient.connect();
  await user2WSClient.connect();
  await user1WSClient.login(username1, password1);
  await user2WSClient.login(username2, password2);
  
  // Subscribe user2 to notifications (not viewing room)
  await user2WSClient.subscribeToUserNotifications();
  
  // Clear events
  user1WSClient.clearEvents();
  user2WSClient.clearEvents();
  
  // Send message using chosen method
  const message = `Test message - ${Date.now()}`;
  
  // Option 1: WebSocket Direct
  await user1WSClient.sendMessageToChannel(testChannelId, message);
  
  // Option 2: REST API  
  // await user1APIClient.sendMessage(testChannelId, message);
  
  // Option 3: Meteor Method
  // await user1APIClient.sendMessageViaMethodCall(testChannelId, message);
  
  // Wait for events (adjust timing based on method)
  await new Promise(resolve => setTimeout(resolve, 1000)); // WebSocket/Meteor
  // await new Promise(resolve => setTimeout(resolve, 3000)); // REST API
  
  // Validate events
  const user2Events = user2WSClient.getEvents();
  expect(user2Events.length).toBe(3); // Not viewing: 3 events expected
  
  // Validate event types
  expect(user2Events.some(e => e.eventName?.includes('rooms-changed'))).toBe(true);
  expect(user2Events.some(e => e.eventName?.includes('notification'))).toBe(true);
  expect(user2Events.some(e => e.eventName?.includes('subscriptions-changed'))).toBe(true);
});
```

### **Performance Benchmarking**

```typescript
test('Message method performance comparison', async ({ fixtures }) => {
  const methods = [
    { name: 'WebSocket', fn: () => wsClient.sendMessageToChannel(roomId, msg) },
    { name: 'REST API', fn: () => apiClient.sendMessage(roomId, msg) },
    { name: 'Meteor Method', fn: () => apiClient.sendMessageViaMethodCall(roomId, msg) }
  ];
  
  for (const method of methods) {
    const startTime = Date.now();
    
    await method.fn();
    
    // Wait for WebSocket events
    await waitForEvents(user2WSClient, 3, 5000);
    
    const endTime = Date.now();
    console.log(`${method.name}: ${endTime - startTime}ms total time`);
  }
});
```

---

## 🎯 Best Practices

### **Method Selection Criteria**

#### **Choose WebSocket Direct When:**
- Building real-time chat applications
- Need immediate event propagation
- Persistent connection is acceptable
- Client supports WebSocket connections

#### **Choose REST API When:**
- Building external integrations
- Need HTTP request/response reliability
- Integrating with webhooks or bots
- Client doesn't support WebSocket

#### **Choose Meteor Method When:**
- Need HTTP convenience with WebSocket performance
- Building hybrid applications
- Want near real-time with HTTP transport
- Need compatibility with existing Meteor clients

### **Event Validation Strategies**

```typescript
// Validate event timing based on method
function getExpectedEventDelay(method: 'websocket' | 'rest' | 'meteor'): number {
  switch (method) {
    case 'websocket': return 100;   // 100ms
    case 'meteor': return 500;      // 500ms  
    case 'rest': return 2000;       // 2000ms
  }
}

// Use in tests
const delay = getExpectedEventDelay('rest');
await new Promise(resolve => setTimeout(resolve, delay));
```

### **Error Recovery Patterns**

```typescript
// WebSocket with fallback
async function sendMessageWithFallback(roomId: string, message: string) {
  try {
    // Try WebSocket first
    await wsClient.sendMessageToChannel(roomId, message);
  } catch (wsError) {
    console.warn('WebSocket failed, falling back to REST API');
    // Fallback to REST API
    await apiClient.sendMessage(roomId, message);
  }
}
```

This guide provides comprehensive understanding of message sending methods and their WebSocket event patterns for effective testing and implementation.