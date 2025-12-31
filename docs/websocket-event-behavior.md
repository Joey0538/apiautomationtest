# WebSocket Event Behavior Analysis

This document explains the observed WebSocket event patterns in Rocket.Chat based on user viewing states and message sending methods.

## 🔌 SockJS Protocol Overview

Rocket.Chat uses the SockJS protocol over WebSocket for real-time communication. Understanding the SockJS frame format is essential for proper WebSocket implementation.

### **SockJS Frame Types**

| Frame Type | Format | Description | Example |
|------------|--------|-------------|---------|
| **Open** | `o` | Connection established | `o` |
| **Heartbeat** | `h` | Keep-alive signal | `h` |
| **Message** | `a[...]` | Array of JSON messages | `a["message1","message2"]` |
| **Close** | `c[code,"reason"]` | Connection termination | `c[3000,"Go away!"]` |

### **SockJS Close Codes**

| Code | Meaning | Usage |
|------|---------|-------|
| `1000` | Normal closure | Standard clean disconnect |
| `1001` | Going away | Client navigating away/refreshing |
| `1002` | Protocol error | SockJS protocol violation |
| `1006` | Connection lost | Abnormal connection termination |
| `2010` | Another connection still open | Multiple connection conflict |
| `3000` | Go away | Server-initiated termination |

### **DDP Over SockJS**

Rocket.Chat implements the DDP (Distributed Data Protocol) over SockJS:

```
WebSocket Transport → SockJS Protocol → DDP Application Layer
```

**DDP Message Structure:**
```json
{
  "msg": "connect|method|sub|unsub|ping|pong|result|ready|changed|added|removed",
  "id": "unique-message-id",
  "method": "methodName",
  "params": [...],
  "collection": "collectionName",
  "fields": {...}
}
```

## 📊 Overview of WebSocket Event Patterns

### **Key Finding**: User viewing state significantly affects WebSocket event types and counts

| User State | Events Received | Event Types |
|------------|----------------|-------------|
| **Not Viewing Room** | 2 events | `notification` + `rooms-changed` |
| **Viewing Room** | 3 events | `notification` + `rooms-changed` + `room-message` |

## 🎯 **Message Method Consistency Analysis**

### **Critical Finding**: All message sending methods produce **identical event counts** 

| Message Method | User2 NOT Viewing | User2 IS Viewing | Timing |
|---|---|---|---|
| **WebSocket Direct** | **2 events** | **3 events** | Immediate (0-10ms) |
| **REST API** | **2 events** | **3 events** | Delayed (100-500ms) |
| **Meteor Method** | **2 events** | **3 events** | Near immediate (10-50ms) |

### **Event Breakdown by User State:**

**When User2 NOT viewing room (2 events):**
1. `notification` event (stream-notify-user)
2. `rooms-changed` event (stream-notify-user)

**When User2 IS viewing room (3 events):**
1. `notification` event (stream-notify-user)  
2. `rooms-changed` event (stream-notify-user)
3. **Room message event** (stream-room-messages) - *Additional because subscribed to room*

**✅ Consistency Rule**: Event counts depend on **user viewing state**, NOT on **message sending method**

## 🔍 Detailed Event Analysis

### 1. **User NOT Viewing Room**

When a user is **not currently viewing** a room but receives a message:

```json
Event 1: rooms-changed
{
  "collection": "stream-notify-user",
  "fields": {
    "eventName": "{userId}/rooms-changed",
    "args": [
      {
        "type": "updated",
        "room": {
          "_id": "roomId",
          "alert": true,
          "unread": 1,
          "lastMessage": {
            "msg": "The actual message content",
            "ts": "2023-12-31T12:00:00.000Z"
          }
        }
      }
    ]
  }
}

Event 2: notification
{
  "collection": "stream-notify-user", 
  "fields": {
    "eventName": "{userId}/notification",
    "args": [
      {
        "title": "#channel-name",
        "text": "username: message content",
        "payload": {
          "sender": {
            "_id": "senderId",
            "username": "senderUsername"
          },
          "message": {
            "_id": "messageId",
            "msg": "The actual message content"
          }
        }
      }
    ]
  }
}

Event 3: subscriptions-changed
{
  "collection": "stream-notify-user",
  "fields": {
    "eventName": "{userId}/subscriptions-changed",
    "args": [
      {
        "type": "updated", 
        "_id": "subscriptionId",
        "unread": 1,
        "alert": true
      }
    ]
  }
}
```

### 2. **User IS Viewing Room**

When a user is **currently viewing** a room and receives a message:

```json
Event 1: rooms-changed
{
  "collection": "stream-notify-user",
  "fields": {
    "eventName": "{userId}/rooms-changed", 
    "args": [
      {
        "type": "updated",
        "room": {
          "_id": "roomId",
          "alert": false,  // Notice: no alert since user is viewing
          "unread": 0,     // Notice: no unread count increase
          "lastMessage": {
            "msg": "The actual message content",
            "ts": "2023-12-31T12:00:00.000Z"
          }
        }
      }
    ]
  }
}

Event 2: subscriptions-changed  
{
  "collection": "stream-notify-user",
  "fields": {
    "eventName": "{userId}/subscriptions-changed",
    "args": [
      {
        "type": "updated",
        "_id": "subscriptionId", 
        "unread": 0,     // Notice: no unread count
        "alert": false   // Notice: no alert
      }
    ]
  }
}

// Notice: NO notification event - this is suppressed when user is viewing
```

## 🏠 Room Subscription Patterns

### **When User Starts Viewing a Room**

The subscription process involves multiple WebSocket events:

```
📋 Room Viewing Subscription Sequence:

1. User subscribes to room events
   ├── 4 "sub" events (different subscription types)
   └── 4 "ready" confirmation events

2. User marks room as read (API call)
   ├── Updates subscription state
   └── Triggers additional event notifications

Total: ~8 events when user starts viewing a room
```

#### **Observed Subscription Events:**
```json
Sub Event 1: stream-room-messages
{
  "msg": "sub",
  "id": "subscriptionId1", 
  "name": "stream-room-messages",
  "params": ["roomId", false]
}

Sub Event 2: stream-notify-room
{
  "msg": "sub",
  "id": "subscriptionId2",
  "name": "stream-notify-room", 
  "params": ["roomId/deleteMessage", false]
}

Sub Event 3: stream-notify-room (typing)
{
  "msg": "sub",
  "id": "subscriptionId3",
  "name": "stream-notify-room",
  "params": ["roomId/typing", false] 
}

Sub Event 4: stream-notify-room (user activity)
{
  "msg": "sub", 
  "id": "subscriptionId4",
  "name": "stream-notify-room",
  "params": ["roomId/user-activity", false]
}
```

#### **Ready Confirmations:**
```json
Ready Event 1-4: Subscription confirmations
{
  "msg": "ready",
  "subs": ["subscriptionId1", "subscriptionId2", "subscriptionId3", "subscriptionId4"]
}
```

### **When User Stops Viewing a Room**

The unsubscription process:

```
📋 Room Unviewing Sequence:

1. User unsubscribes from room events  
   ├── 4 "nosub" events (removing subscriptions)
   └── 4 cleanup/read status events

Total: ~8 events when user stops viewing a room
```

## 📤 Message Sending Method Comparison

### 1. **WebSocket Direct Message** (`sendMessageToChannel`)

**Method**: DDP protocol method call
```json
{
  "msg": "method",
  "method": "sendMessage",
  "params": [{
    "rid": "roomId", 
    "msg": "message content"
  }]
}
```

**Events Triggered**: 
- Immediate response for sender
- Real-time events for other room subscribers
- User notification events based on viewing state

### 2. **REST API Message** (`/chat.sendMessage`)

**Method**: HTTP POST to REST endpoint
```json
{
  "message": {
    "rid": "roomId",
    "msg": "message content" 
  }
}
```

**Events Triggered**:
- ✅ **Does trigger WebSocket events** through changestream watchers
- Same event patterns as WebSocket messages
- Slight delay due to changestream processing

### 3. **Meteor Method Call** (`/method.call/sendMessage`)

**Method**: HTTP POST mimicking DDP method
```json
{
  "message": JSON.stringify({
    "rid": "roomId",
    "msg": "message content"
  })
}
```

**Events Triggered**:
- ✅ **Does trigger WebSocket events** 
- Behaves similarly to direct WebSocket calls
- Same event patterns as other methods

## 🧠 Key Behavioral Insights

### **Notification Suppression Logic**
```
IF user is viewing room:
  ├── Send rooms-changed event (but with alert: false, unread: 0)
  ├── Send subscriptions-changed event (but with alert: false, unread: 0)  
  └── SUPPRESS notification event (no popup/badge)

ELSE (user not viewing room):
  ├── Send rooms-changed event (with alert: true, unread: +1)
  ├── Send notification event (with title, text, payload for popup)
  └── Send subscriptions-changed event (with alert: true, unread: +1)
```

### **Real-time Event Propagation**
```
Message Sent → Rocket.Chat Server → Multiple Outputs:
├── Direct WebSocket subscribers (immediate)
├── Changestream watchers (modules.watcher)
└── User notification system
```

### **Event Collections**
- **`stream-notify-user`**: User-specific notifications and updates
- **`stream-room-messages`**: Real-time room message events
- **`stream-notify-room`**: Room-specific events (typing, deletions, etc.)
- **`stream-notify-logged`**: Global logged user notifications

## 🔬 Testing Scenarios

### **Scenario Matrix**

| Sender Method | Receiver State | Expected Events | Notification |
|---------------|----------------|-----------------|--------------|
| WebSocket | Not Viewing | 3 events | ✅ Yes |
| WebSocket | Viewing | 2 events | ❌ Suppressed |
| REST API | Not Viewing | 3 events | ✅ Yes |
| REST API | Viewing | 2 events | ❌ Suppressed |
| Meteor Method | Not Viewing | 3 events | ✅ Yes |
| Meteor Method | Viewing | 2 events | ❌ Suppressed |

### **Event Count Validation**

Use this validation logic in tests:

```typescript
function validateEventCounts(userState: 'viewing' | 'not-viewing', events: WebSocketEvent[]) {
  if (userState === 'not-viewing') {
    expect(events.length).toBe(3);
    expect(events.some(e => e.eventName?.includes('notification'))).toBe(true);
  } else {
    expect(events.length).toBe(2);
    expect(events.some(e => e.eventName?.includes('notification'))).toBe(false);
  }
}
```

## 📈 Performance Considerations

### **WebSocket Event Volume**
- High-traffic rooms can generate many events
- User viewing state significantly impacts notification load
- Subscription management is crucial for performance

### **Changestream Latency**
- REST API calls have slight delay (~100-500ms) before WebSocket events
- Direct WebSocket calls are immediate
- Meteor method calls are nearly immediate

This analysis provides the foundation for comprehensive WebSocket event testing and validation in Rocket.Chat automation scenarios.