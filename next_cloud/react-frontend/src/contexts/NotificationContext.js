import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';

const NotificationContext = createContext();

// Action types
const NOTIFICATION_ACTIONS = {
  ADD_NOTIFICATION: 'ADD_NOTIFICATION',
  REMOVE_NOTIFICATION: 'REMOVE_NOTIFICATION',
  CLEAR_ALL: 'CLEAR_ALL',
  SET_CONNECTION_STATUS: 'SET_CONNECTION_STATUS',
  SET_WEBSOCKET: 'SET_WEBSOCKET'
};

// Initial state
const initialState = {
  notifications: [],
  connectionStatus: 'disconnected',
  websocket: null,
  maxNotifications: 5,
  autoDismissTimeout: 5000
};

// Reducer
function notificationReducer(state, action) {
  switch (action.type) {
    case NOTIFICATION_ACTIONS.ADD_NOTIFICATION:
      const newNotifications = [...state.notifications, action.payload];
      // Keep only the latest notifications
      const limitedNotifications = newNotifications.slice(-state.maxNotifications);
      return {
        ...state,
        notifications: limitedNotifications
      };

    case NOTIFICATION_ACTIONS.REMOVE_NOTIFICATION:
      return {
        ...state,
        notifications: state.notifications.filter(n => n.id !== action.payload)
      };

    case NOTIFICATION_ACTIONS.CLEAR_ALL:
      return {
        ...state,
        notifications: []
      };

    case NOTIFICATION_ACTIONS.SET_CONNECTION_STATUS:
      return {
        ...state,
        connectionStatus: action.payload
      };

    case NOTIFICATION_ACTIONS.SET_WEBSOCKET:
      return {
        ...state,
        websocket: action.payload
      };

    default:
      return state;
  }
}

// WebSocket connection manager
class WebSocketManager {
  constructor(url, onMessage, onStatusChange) {
    this.url = url;
    this.onMessage = onMessage;
    this.onStatusChange = onStatusChange;
    this.ws = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectDelay = 3000;
    this.heartbeatInterval = null;
  }

  connect() {
    try {
      this.ws = new WebSocket(this.url);
      
      this.ws.onopen = () => {
        console.log('[SmartTalk] WebSocket connected');
        this.reconnectAttempts = 0;
        this.onStatusChange('connected');
        this.startHeartbeat();
        this.authenticate();
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.onMessage(data);
        } catch (error) {
          console.error('[SmartTalk] Invalid message format:', error);
        }
      };

      this.ws.onclose = () => {
        console.log('[SmartTalk] WebSocket disconnected');
        this.onStatusChange('disconnected');
        this.stopHeartbeat();
        this.scheduleReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('[SmartTalk] WebSocket error:', error);
        this.onStatusChange('error');
      };

    } catch (error) {
      console.error('[SmartTalk] WebSocket connection failed:', error);
      this.scheduleReconnect();
    }
  }

  authenticate() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const token = this.getRequestToken();
      const userId = this.getCurrentUserId();
      
      this.ws.send(JSON.stringify({
        type: 'auth',
        token: token,
        userId: userId
      }));
    }
  }

  getRequestToken() {
    return window.OC?.requestToken || 
           document.querySelector('meta[name="requesttoken"]')?.content || '';
  }

  getCurrentUserId() {
    return window.OC?.currentUser?.uid || 'anonymous';
  }

  startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 30000);
  }

  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  scheduleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      setTimeout(() => {
        this.reconnectAttempts++;
        console.log(`[SmartTalk] Reconnecting... (attempt ${this.reconnectAttempts})`);
        this.connect();
      }, this.reconnectDelay);
    } else {
      console.error('[SmartTalk] Max reconnection attempts reached');
      this.onStatusChange('failed');
    }
  }

  send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  disconnect() {
    this.stopHeartbeat();
    if (this.ws) {
      this.ws.close();
    }
  }
}

// Provider component
export function NotificationProvider({ children, websocketUrl = 'ws://localhost:3001' }) {
  const [state, dispatch] = useReducer(notificationReducer, initialState);

  const handleWebSocketMessage = useCallback((data) => {
    switch (data.type) {
      case 'new_message':
        dispatch({
          type: NOTIFICATION_ACTIONS.ADD_NOTIFICATION,
          payload: {
            id: data.message.id || Date.now() + Math.random(),
            sender: data.message.sender || 'Unknown',
            content: data.message.content || '',
            timestamp: data.message.timestamp || Date.now(),
            roomToken: data.message.roomToken,
            roomName: data.message.roomName || 'Talk',
            type: 'message'
          }
        });
        break;
      case 'auth_success':
        console.log('[SmartTalk] Authentication successful');
        break;
      case 'pong':
        // Heartbeat response
        break;
      default:
        console.log('[SmartTalk] Unknown message type:', data.type);
    }
  }, []);

  const handleStatusChange = useCallback((status) => {
    dispatch({
      type: NOTIFICATION_ACTIONS.SET_CONNECTION_STATUS,
      payload: status
    });
  }, []);

  // Initialize WebSocket connection
  useEffect(() => {
    const wsManager = new WebSocketManager(
      websocketUrl,
      handleWebSocketMessage,
      handleStatusChange
    );

    dispatch({
      type: NOTIFICATION_ACTIONS.SET_WEBSOCKET,
      payload: wsManager
    });

    wsManager.connect();

    return () => {
      wsManager.disconnect();
    };
  }, [websocketUrl, handleWebSocketMessage, handleStatusChange]);

  // Auto-dismiss notifications
  useEffect(() => {
    state.notifications.forEach(notification => {
      if (notification.type === 'message') {
        const timer = setTimeout(() => {
          dispatch({
            type: NOTIFICATION_ACTIONS.REMOVE_NOTIFICATION,
            payload: notification.id
          });
        }, state.autoDismissTimeout);

        return () => clearTimeout(timer);
      }
    });
  }, [state.notifications, state.autoDismissTimeout]);

  // Context value
  const value = {
    ...state,
    addNotification: (notification) => {
      dispatch({
        type: NOTIFICATION_ACTIONS.ADD_NOTIFICATION,
        payload: notification
      });
    },
    removeNotification: (id) => {
      dispatch({
        type: NOTIFICATION_ACTIONS.REMOVE_NOTIFICATION,
        payload: id
      });
    },
    clearAllNotifications: () => {
      dispatch({
        type: NOTIFICATION_ACTIONS.CLEAR_ALL
      });
    },
    reconnect: () => {
      if (state.websocket) {
        state.websocket.connect();
      }
    }
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

// Hook to use the notification context
export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}

export default NotificationContext;
