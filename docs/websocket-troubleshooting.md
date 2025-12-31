# WebSocket Troubleshooting Guide

This guide covers common WebSocket connection issues and their solutions.

## 🐛 Common Issues and Fixes

### **"Discarding message with invalid JSON close" Server Logs**

#### **Problem:**
You see these logs in your Rocket.Chat server when running tests:
```
I20251231-03:45:13.089(8)? Discarding message with invalid JSON close
I20251231-03:45:17.389(8)? Discarding message with invalid JSON close
I20251231-03:45:17.391(8)? Discarding message with invalid JSON close
```

#### **Root Cause:**
The WebSocket client was sending incorrect SockJS close frames:
```javascript
// ❌ INCORRECT - Causes "invalid JSON close" errors
this.ws.send('["close"]');
```

This format is interpreted by SockJS as a message frame `a["close"]`, not a close frame, causing the server to try parsing "close" as a DDP message.

#### **Solution:**
Use the proper SockJS close frame format:
```javascript
// ✅ CORRECT - Proper SockJS close frame
this.ws.send('c[3000,"Client disconnecting"]');
```

#### **SockJS Protocol Reference:**

**Frame Types:**
- `o` - Open frame (connection established)
- `h` - Heartbeat frame (keep-alive)
- `a[...]` - Message frame (array of JSON messages)
- `c[code,"reason"]` - Close frame (connection termination)

**Common Close Codes:**
- `1000` - Normal closure
- `1001` - Going away (client navigating away)
- `1002` - Protocol error
- `1006` - Connection lost abnormally
- `3000` - Go away (server-initiated termination)

#### **Implementation:**
```javascript
disconnect(): void {
  if (this.ws) {
    try {
      // Only send close frame if connection is still active
      if (this.isConnected && this.ws.readyState === this.ws.OPEN) {
        // Send proper SockJS close frame format: c[code,"reason"]
        this.ws.send('c[3000,"Client disconnecting"]');
      }
    } catch (error) {
      console.warn('Could not send SockJS close frame:', error.message);
    }
    
    this.ws.close();
    this.ws = null;
  }
  
  // Clean up state
  this.isConnected = false;
  this.isAuthenticated = false;
}
```

### **WebSocket Connection State Issues**

#### **Problem:**
Tests fail with connection state errors or memory leaks from unclosed connections.

#### **Solution:**
Always clean up WebSocket connections properly:

```javascript
// ✅ GOOD - Proper cleanup in test fixtures
export const test = base.extend<WebSocketFixtures>({
  user1WSClient: async ({}, use) => {
    const client = new RocketChatWebSocketClient(config.url);
    await use(client);
    client.disconnect(); // Automatic cleanup
  }
});
```

#### **Best Practices:**
1. **Always disconnect in fixtures** - Automatic cleanup prevents resource leaks
2. **Check connection state** - Only send close frames when connection is open
3. **Handle errors gracefully** - Wrap disconnect logic in try-catch
4. **Reset all state** - Clear user ID, session ID, authentication flags

### **Connection Timeout Issues**

#### **Problem:**
WebSocket connections hang or timeout during tests.

#### **Solution:**
Implement proper timeout handling:

```javascript
async connect(): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error('WebSocket connection timeout'));
    }, 10000); // 10 second timeout
    
    this.ws.on('open', () => {
      clearTimeout(timeout);
      resolve();
    });
    
    this.ws.on('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
}
```

### **Authentication State Issues**

#### **Problem:**
Tests fail because WebSocket authentication state is not properly managed.

#### **Solution:**
Track authentication state properly:

```javascript
async login(username: string, password: string): Promise<LoginResult> {
  if (!this.isConnected) {
    throw new Error('Must be connected before login');
  }
  
  // Send login method...
  
  // On successful response:
  this.isAuthenticated = true;
  this.userId = response.result.id;
  
  return response.result as LoginResult;
}

disconnect(): void {
  // Always reset authentication state
  this.isAuthenticated = false;
  this.userId = null;
  this.sessionId = null;
}
```

## 🧪 Testing WebSocket Behavior

### **Disconnect Tests**
```bash
# Test clean disconnect behavior
npm run test:disconnect
```

### **Connection Tests**
```bash
# Test basic connection functionality
npm run test:connection
```

### **Integration Tests**
```bash
# Test full WebSocket + API integration
npm run test:simple-api
```

## 📊 Monitoring Server Logs

### **What to Watch For:**

#### **Good Signs:**
- No "Discarding message" errors
- Clean connection establishment logs
- Proper authentication flow logs

#### **Warning Signs:**
- `Discarding message with invalid JSON close`
- Connection timeout errors
- Authentication failure loops
- Memory leak indicators

### **Log Analysis:**
```bash
# Monitor Rocket.Chat logs for WebSocket issues
meteor logs | grep -i "discarding\|websocket\|close"
```

## 🔧 Debugging Tips

### **Enable Debug Logging:**
```javascript
const client = new RocketChatWebSocketClient(url);
// Add debug logging to see exact messages
client.onMessage((message) => {
  console.log('WebSocket received:', message);
});
```

### **Check Connection State:**
```javascript
const status = client.getConnectionStatus();
console.log('Connection state:', {
  isConnected: status.isConnected,
  isAuthenticated: status.isAuthenticated,
  userId: status.userId,
  sessionId: status.sessionId
});
```

### **Validate Message Format:**
```javascript
// Ensure messages follow DDP protocol
const message = {
  msg: 'method',
  method: 'sendMessage',
  params: [/* ... */]
};
```

## 📋 Complete SockJS Protocol Reference

### **SockJS Frame Types - Complete Specification**

| Frame | Format | Purpose | Example | When Sent |
|-------|--------|---------|---------|-----------|
| **Open** | `o` | Connection established | `o` | After WebSocket handshake |
| **Heartbeat** | `h` | Keep connection alive | `h` | Every 25 seconds (configurable) |
| **Message** | `a[...]` | JSON message array | `a["msg1","msg2"]` | For DDP communication |
| **Close** | `c[code,"reason"]` | Terminate connection | `c[3000,"Go away!"]` | During clean disconnect |

### **SockJS Close Code Reference**

| Code | RFC Status | Meaning | Usage Example |
|------|------------|---------|---------------|
| **1000** | Standard | Normal Closure | User closes chat window |
| **1001** | Standard | Going Away | Browser refresh/navigation |
| **1002** | Standard | Protocol Error | Invalid SockJS frame |
| **1003** | Standard | Unsupported Data | Non-text frame received |
| **1006** | Reserved | Abnormal Closure | Network connection lost |
| **1007** | Standard | Invalid UTF-8 | Malformed text data |
| **1008** | Standard | Policy Violation | Server security policy |
| **1011** | Standard | Internal Server Error | Server-side exception |
| **2010** | SockJS | Another connection open | Multiple tab conflict |
| **3000** | SockJS | Go away | Server maintenance |

### **DDP Message Structure Over SockJS**

All DDP messages are sent as SockJS message frames:

```
SockJS Frame: a["DDP_JSON_MESSAGE"]
             ↓
DDP Message: {"msg":"type","id":"123",...}
```

**Common DDP Message Types:**
```json
// Connection Lifecycle
{"msg": "connect", "version": "1", "support": ["1"]}
{"msg": "connected", "session": "abc123"}

// Authentication  
{"msg": "method", "method": "login", "params": [...], "id": "1"}
{"msg": "result", "id": "1", "result": {"id":"userId","token":"..."}}

// Subscriptions
{"msg": "sub", "name": "stream-room-messages", "params": ["roomId"], "id": "2"}
{"msg": "ready", "subs": ["2"]}
{"msg": "nosub", "id": "2", "error": {"error": "not-found"}}

// Real-time Data
{"msg": "changed", "collection": "stream-room-messages", "id": "sub1", "fields": {...}}
{"msg": "added", "collection": "users", "id": "userId", "fields": {...}}
{"msg": "removed", "collection": "messages", "id": "messageId"}

// Heartbeat (DDP level)
{"msg": "ping", "id": "ping1"}
{"msg": "pong", "id": "ping1"}
```

### **Connection State Diagram**

```
[DISCONNECTED]
       ↓ WebSocket.connect()
[CONNECTING]
       ↓ WebSocket 'open' event
[WEBSOCKET_OPEN]
       ↓ Send/Receive: o
[SOCKJS_OPEN]  
       ↓ Send: a["{\"msg\":\"connect\"}"]
[DDP_CONNECTING]
       ↓ Receive: a["{\"msg\":\"connected\"}"]
[DDP_CONNECTED]
       ↓ Send: a["{\"msg\":\"method\",\"method\":\"login\"}"]
[AUTHENTICATING]
       ↓ Receive: a["{\"msg\":\"result\",\"result\":{...}}"]
[AUTHENTICATED]
       ↓ Send: c[3000,"Disconnecting"]
[DISCONNECTING]
       ↓ WebSocket.close()
[DISCONNECTED]
```

### **Frame Validation Rules**

**Valid SockJS Frames:**
```
✅ o                              (Open)
✅ h                              (Heartbeat) 
✅ a["valid_json"]                (Single message)
✅ a["msg1","msg2"]              (Multiple messages)
✅ c[1000,"Normal closure"]       (Close with reason)
```

**Invalid SockJS Frames:**
```
❌ ["close"]                     (Wrong format - not a close frame)
❌ a[invalid_json]               (Invalid JSON in message)
❌ c["1000","reason"]            (Code should be number, not string)
❌ x                             (Unknown frame type)
```

### **Debugging SockJS Communication**

**Monitor SockJS Frames:**
```javascript
// In browser console or test
const originalSend = WebSocket.prototype.send;
WebSocket.prototype.send = function(data) {
  console.log('→ Sending SockJS frame:', data);
  return originalSend.call(this, data);
};

ws.addEventListener('message', (event) => {
  console.log('← Received SockJS frame:', event.data);
});
```

**Common Frame Patterns:**
```
// Connection establishment
→ (WebSocket connects)
← o
→ a["{\"msg\":\"connect\",\"version\":\"1\"}"]
← a["{\"msg\":\"connected\",\"session\":\"xyz\"}"]

// Message sending
→ a["{\"msg\":\"method\",\"method\":\"sendMessage\",\"params\":[...]}"]
← a["{\"msg\":\"result\",\"id\":\"1\",\"result\":{...}}"]
← a["{\"msg\":\"changed\",\"collection\":\"stream-room-messages\",...}"]

// Clean disconnect
→ c[3000,"Client disconnecting"]
← (WebSocket closes)
```

This troubleshooting guide should help you identify and resolve common WebSocket connection issues in your Rocket.Chat test automation setup.