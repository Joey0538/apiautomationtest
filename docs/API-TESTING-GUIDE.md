# API & WebSocket Testing Guide

## Overview

This guide explains how to test Rocket.Chat using pure API automation with WebSocket event validation - no browser UI interaction required.

## Test Architecture

```
┌──────────────────────────────────┐
│     Test Suite (Playwright)      │
├──────────────┬───────────────────┤
│  API Client  │  WebSocket Client │
├──────────────┼───────────────────┤
│   REST API   │   WebSocket/DDP   │
├──────────────┴───────────────────┤
│      Rocket.Chat Server          │
└──────────────────────────────────┘
```

## Test Files

### 1. `rocketchat-api-client.ts`
Handles all REST API interactions:
- User authentication via `/api/v1/login`
- Sending messages via `/api/v1/method.call/sendMessage`
- Channel operations (join, mark as read)
- Room ID lookups

### 2. `rocketchat-websocket-client.ts`
Manages WebSocket connections:
- SockJS handshake
- DDP protocol communication
- Event subscriptions
- Real-time event capture

### 3. `api-websocket-test.spec.ts`
Main test suite that:
- Uses API for actions (login, send message)
- Validates WebSocket events
- Tests different viewing states
- Verifies event formats

## Running the Tests

### Quick Test WebSocket Connection
```bash
npm run test:connection
```

This runs `test-websocket-connection.ts` which:
- Tests WebSocket connectivity
- Verifies authentication
- Checks event subscriptions

### Run Full API Test Suite
```bash
npm run test:api
```

This executes all API-based tests without browser UI.

## Test Scenarios

### Scenario 1: User NOT Viewing Channel
```javascript
// User2 is NOT actively viewing the test channel
// Expected: User2 receives notification events

1. User1 sends message via API
2. User2 receives:
   - rooms-changed event
   - notification event (with title, text, payload)
   - subscriptions-changed event
```

### Scenario 2: User IS Viewing Channel
```javascript
// User2 marks channel as read (simulates viewing)
// Expected: Notifications may be suppressed

1. User2 calls markChannelAsRead API
2. User1 sends message via API
3. User2 receives:
   - rooms-changed event
   - subscriptions-changed event
   - notification may be suppressed
```

## API Endpoints Used

### Authentication
```http
POST /api/v1/login
{
  "user": "username",
  "password": "password"
}
```

### Send Message (DDP Method Call)
```http
POST /api/v1/method.call/sendMessage
Headers:
  X-Auth-Token: <token>
  X-User-Id: <userId>
Body:
{
  "message": "{\"rid\":\"roomId\",\"msg\":\"Hello\"}"
}
```

### Mark Channel as Read
```http
POST /api/v1/subscriptions.read
Headers:
  X-Auth-Token: <token>
  X-User-Id: <userId>
Body:
{
  "rid": "roomId"
}
```

## WebSocket Events Validated

### 1. rooms-changed
```javascript
{
  "msg": "changed",
  "collection": "stream-notify-user",
  "fields": {
    "eventName": "userId/rooms-changed",
    "args": ["updated", {...}]
  }
}
```

### 2. notification
```javascript
{
  "msg": "changed",
  "collection": "stream-notify-user",
  "fields": {
    "eventName": "userId/notification",
    "args": [{
      "title": "#channelName",
      "text": "username: message",
      "payload": {
        "_id": "messageId",
        "rid": "roomId",
        "sender": {...},
        "message": {...}
      }
    }]
  }
}
```

### 3. subscriptions-changed
```javascript
{
  "msg": "changed",
  "collection": "stream-notify-user",
  "fields": {
    "eventName": "userId/subscriptions-changed",
    "args": ["updated", {...}]
  }
}
```

## Event Validation Logic

The test suite validates:

### Event Counts
```javascript
// Validate expected number of each event type
validateEvents(events, [
  { eventName: 'rooms-changed', count: 1 },
  { eventName: 'notification', count: 1 },
  { eventName: 'subscriptions-changed', count: 1 }
]);
```

### Event Format
```javascript
// Validate required fields in notification
expect(notification.args[0]).toHaveProperty('title');
expect(notification.args[0]).toHaveProperty('text');
expect(notification.args[0]).toHaveProperty('payload');
```

### Viewing State Differences
```javascript
// Compare events when viewing vs not viewing
When NOT viewing: 3 events (including notification)
When IS viewing:  2 events (notification suppressed)
```

## Test Flow

### Setup Phase
1. **API Authentication**
   - Login both users via REST API
   - Store auth tokens

2. **WebSocket Connection**
   - Connect WebSocket clients
   - Perform DDP handshake
   - Authenticate via DDP

3. **Subscribe to Events**
   - Subscribe to user notification streams
   - Clear any existing events

### Test Execution
1. **Action**: Send message via API
2. **Wait**: Allow events to propagate (5 seconds)
3. **Collect**: Gather WebSocket events
4. **Validate**: Check event counts and formats
5. **Assert**: Verify expected behavior

### Cleanup
1. Disconnect WebSocket clients
2. Logout via API
3. Clean up resources

## Debugging

### Enable Verbose Logging
```javascript
// In test file
console.log('Raw WebSocket message:', message);
console.log('Event details:', JSON.stringify(event, null, 2));
```

### Check Connection Status
```javascript
const status = client.getConnectionStatus();
console.log('Connected:', status.isConnected);
console.log('Authenticated:', status.isAuthenticated);
console.log('Session:', status.sessionId);
```

### Monitor Events in Real-time
```javascript
// Watch events as they arrive
client.on('event', (event) => {
  console.log('New event:', event.eventName);
});
```

## Common Issues

### Issue: No WebSocket Events Received
**Solution**: 
- Verify users are members of the test channel
- Check WebSocket authentication succeeded
- Ensure subscriptions were created

### Issue: Authentication Failed
**Solution**:
- Verify credentials in `.env` file
- Check Rocket.Chat server is running
- Ensure users exist in the system

### Issue: Different Event Counts
**Reason**: 
- Event patterns vary based on viewing state
- Notifications suppressed when actively viewing
- Server configuration affects event behavior

## Environment Variables

Required in `.env`:
```env
ROCKETCHAT_URL=http://localhost:3000
USER1_USERNAME=ashwinit
USER1_PASSWORD=1234
USER2_USERNAME=jspalle
USER2_PASSWORD=1234
TEST_CHANNEL_NAME=test
TEST_TIMEOUT=30000
```

## Benefits of API-Only Testing

1. **Faster Execution**: No browser overhead
2. **More Reliable**: No UI flakiness
3. **CI/CD Friendly**: Runs headless easily
4. **Protocol Testing**: Tests actual WebSocket/DDP protocol
5. **Scalable**: Can test many users simultaneously

## Example Test Output

```
📋 SCENARIO 1: User2 NOT viewing the channel
==================================================
📤 User1 sending message via API: "API Test Message..."
⏳ Waiting 5 seconds for WebSocket events...

📊 EVENT ANALYSIS - User2 NOT Viewing Channel:
--------------------------------------------------
👤 USER1 (ashwinit) - Total events: 2
   • rooms-changed: 1 event(s)
   • subscriptions-changed: 1 event(s)

👤 USER2 (jspalle) - Total events: 3
   • rooms-changed: 1 event(s)
   • notification: 1 event(s)
   • subscriptions-changed: 1 event(s)

🔍 VALIDATING USER2 EVENTS (NOT Viewing):
   ✅ Received 1 rooms-changed events as expected
   ✅ Received 1 notification events as expected
   ✅ Received 1 subscriptions-changed events as expected

📬 Notification Details:
   Title: #test
   Text: ashwinit: API Test Message...

✅ Scenario 1 Complete!
```

## Next Steps

1. Add more test scenarios (direct messages, mentions, etc.)
2. Test with multiple channels
3. Performance testing with many concurrent users
4. Add metrics collection
5. Integrate with CI/CD pipeline