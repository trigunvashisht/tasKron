(function(){
  // Small native WebSocket client to connect to ws-service and log incoming task events.
  const DEFAULT_PORT = 4001;
  const EVENTS = ['tasks:created','tasks:updated','tasks:deleted'];

  // Simple event emitter for task events
  const eventHandlers = {};

  function buildWsUrl() {
    const hostOverride = window.__WS_HOST__;
    if (hostOverride) {
      // Clean up the override URL
      const cleaned = hostOverride.replace(/^https?:\/\//, '').replace(/\/$/, '');
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
      return `${protocol}://${cleaned}`;
    }
    const hostname = location.hostname || 'localhost';
    const protocol = hostname === 'localhost' ? 'ws' : (location.protocol === 'https:' ? 'wss' : 'ws');
    const port = DEFAULT_PORT;
    return `${protocol}://${hostname}:${port}`;
  }

  let socket = null;
  let reconnectTimer = null;

  function connect() {
    const url = buildWsUrl();
    try {
      socket = new WebSocket(url);
    } catch (err) {
      console.warn('[ws-client] failed to create WebSocket', err);
      scheduleReconnect();
      return;
    }

    socket.addEventListener('open', () => {
      console.log('[ws-client] connected to', url);
    });

    socket.addEventListener('message', (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data && data.event) {
          console.log(`[ws-client] ${data.event}`, data.payload);
          // Trigger registered event handlers
          if (eventHandlers[data.event]) {
            eventHandlers[data.event].forEach(handler => {
              try {
                handler(data.payload);
              } catch (err) {
                console.error('[ws-client] handler error', err);
              }
            });
          }
        } else {
          console.log('[ws-client] raw', data);
        }
      } catch (err) {
        console.warn('[ws-client] invalid message', ev.data);
      }
    });

    socket.addEventListener('close', (ev) => {
      console.warn('[ws-client] closed', ev.code, ev.reason);
      scheduleReconnect();
    });

    socket.addEventListener('error', (err) => {
      console.warn('[ws-client] error', err);
    });
  }

  function scheduleReconnect() {
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, 3000);
  }

  // Public API - expose event listener registration
  window.wsClient = {
    on: function(eventName, callback) {
      if (!eventHandlers[eventName]) {
        eventHandlers[eventName] = [];
      }
      eventHandlers[eventName].push(callback);
    },
    off: function(eventName, callback) {
      if (!eventHandlers[eventName]) return;
      const index = eventHandlers[eventName].indexOf(callback);
      if (index > -1) {
        eventHandlers[eventName].splice(index, 1);
      }
    }
  };

  connect();
})();
