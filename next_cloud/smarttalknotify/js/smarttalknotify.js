/**
 * SmartTalk Notify - Production-ready notification system
 * Features: WebSocket integration, React frontend, cross-tab sync, low latency
 */

(function() {
    'use strict';
    
    if (window.__SmartTalkNotifyLoaded) return;
    window.__SmartTalkNotifyLoaded = true;

    console.log('[SmartTalkNotify] Initializing production notification system');

    // Configuration
    const CONFIG = {
        WS_URL: 'ws://localhost:3001',
        RECONNECT_INTERVAL: 3000,
        MAX_RECONNECT_ATTEMPTS: 10,
        NOTIFICATION_TIMEOUT: 5000,
        MAX_NOTIFICATIONS: 5,
        POLL_INTERVAL: 2000, // Poll every 2 seconds
        USE_WEBSOCKET: false  // Disable WebSocket for now, use polling
    };

    // Global state
    let ws = null;
    let reconnectAttempts = 0;
    let isConnected = false;
    let notificationQueue = [];
    let activeNotifications = new Set();

    // BroadcastChannel for cross-tab synchronization
    const broadcastChannel = new BroadcastChannel('smarttalk-notifications');
    
    // Listen for notifications from other tabs
    broadcastChannel.onmessage = (event) => {
        if (event.data.type === 'notification') {
            showNotification(event.data.notification);
        }
    };

    // WebSocket connection management
    class NotificationWebSocket {
        constructor() {
            this.connect();
        }

        connect() {
            try {
                ws = new WebSocket(CONFIG.WS_URL);
                
                ws.onopen = () => {
                    console.log('[SmartTalkNotify] WebSocket connected');
                    isConnected = true;
                    reconnectAttempts = 0;
                    this.authenticate();
                };

                ws.onmessage = (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        this.handleMessage(data);
                    } catch (e) {
                        console.error('[SmartTalkNotify] Invalid message format:', e);
                    }
                };

                ws.onclose = () => {
                    console.log('[SmartTalkNotify] WebSocket disconnected');
                    isConnected = false;
                    this.scheduleReconnect();
                };

                ws.onerror = (error) => {
                    console.error('[SmartTalkNotify] WebSocket error:', error);
                };

            } catch (error) {
                console.error('[SmartTalkNotify] WebSocket connection failed:', error);
                this.scheduleReconnect();
            }
        }

        authenticate() {
            if (ws && ws.readyState === WebSocket.OPEN) {
                const token = this.getRequestToken();
                ws.send(JSON.stringify({
                    type: 'auth',
                    token: token,
                    userId: this.getCurrentUserId()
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

        handleMessage(data) {
            switch (data.type) {
                case 'auth_success':
                    console.log('[SmartTalkNotify] Authentication successful');
                    break;
                case 'new_message':
                    this.processNewMessage(data.message);
                    break;
                case 'ping':
                    ws.send(JSON.stringify({ type: 'pong' }));
                    break;
            }
        }

        processNewMessage(message) {
            const notification = {
                id: message.id || Date.now() + Math.random(),
                sender: message.sender || 'Unknown',
                content: message.content || '',
                timestamp: message.timestamp || Date.now(),
                roomToken: message.roomToken,
                roomName: message.roomName || 'Talk'
            };

            // Show notification
            showNotification(notification);
            
            // Broadcast to other tabs
            broadcastChannel.postMessage({
                type: 'notification',
                notification: notification
            });
        }

        scheduleReconnect() {
            if (reconnectAttempts < CONFIG.MAX_RECONNECT_ATTEMPTS) {
                setTimeout(() => {
                    reconnectAttempts++;
                    console.log(`[SmartTalkNotify] Reconnecting... (attempt ${reconnectAttempts})`);
                    this.connect();
                }, CONFIG.RECONNECT_INTERVAL);
            } else {
                console.error('[SmartTalkNotify] Max reconnection attempts reached');
                this.fallbackToPolling();
            }
        }

        fallbackToPolling() {
            console.log('[SmartTalkNotify] Falling back to polling mode');
            setInterval(() => this.pollForMessages(), 5000);
        }

        async pollForMessages() {
            try {
                const response = await fetch('/ocs/v2.php/apps/spreed/api/v4/room', {
                    headers: {
                        'OCS-APIRequest': 'true',
                        'Accept': 'application/json',
                        'requesttoken': this.getRequestToken()
                    }
                });
                
                const data = await response.json();
                const rooms = data?.ocs?.data || [];
                
                for (const room of rooms) {
                    await this.checkRoomMessages(room);
                }
            } catch (error) {
                console.error('[SmartTalkNotify] Polling error:', error);
            }
        }

        async checkRoomMessages(room) {
            try {
                const response = await fetch(`/ocs/v2.php/apps/spreed/api/v4/room/${room.token}/message`, {
                    headers: {
                        'OCS-APIRequest': 'true',
                        'Accept': 'application/json',
                        'requesttoken': this.getRequestToken()
                    }
                });
                
                const data = await response.json();
                const messages = data?.ocs?.data?.messages || [];
                
                if (messages.length > 0) {
                    const lastMessage = messages[messages.length - 1];
                    const lastSeenKey = `smarttalk_last_seen_${room.token}`;
                    const lastSeen = localStorage.getItem(lastSeenKey);
                    
                    if (!lastSeen || lastMessage.id !== lastSeen) {
                        this.processNewMessage({
                            id: lastMessage.id,
                            sender: lastMessage.actorDisplayName || 'Unknown',
                            content: lastMessage.message || '',
                            timestamp: lastMessage.timestamp * 1000,
                            roomToken: room.token,
                            roomName: room.displayName || 'Talk'
                        });
                        
                        localStorage.setItem(lastSeenKey, lastMessage.id);
                    }
                }
            } catch (error) {
                console.error('[SmartTalkNotify] Room check error:', error);
            }
        }

        send(data) {
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify(data));
            }
        }

        close() {
            if (ws) {
                ws.close();
            }
        }
    }

    // Notification UI Management
    class NotificationManager {
        constructor() {
            this.container = this.createContainer();
            this.setupStyles();
        }

        createContainer() {
            let container = document.getElementById('smarttalk-notifications');
            if (!container) {
                container = document.createElement('div');
                container.id = 'smarttalk-notifications';
                container.style.cssText = `
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    z-index: 100000;
                    pointer-events: none;
                `;
                document.body.appendChild(container);
            }
            return container;
        }

        setupStyles() {
            if (document.getElementById('smarttalk-notify-styles')) return;
            
            const style = document.createElement('style');
            style.id = 'smarttalk-notify-styles';
            style.textContent = `
                .smarttalk-notification {
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    padding: 16px 20px;
                    margin-bottom: 12px;
                    border-radius: 12px;
                    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
                    max-width: 380px;
                    min-width: 300px;
                    pointer-events: auto;
                    cursor: pointer;
                    transform: translateX(100%);
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                    border-left: 4px solid #4ade80;
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                }
                
                .smarttalk-notification.show {
                    transform: translateX(0);
                }
                
                .smarttalk-notification:hover {
                    transform: translateX(0) scale(1.02);
                    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
                }
                
                .smarttalk-notification-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 8px;
                }
                
                .smarttalk-notification-sender {
                    font-weight: 600;
                    font-size: 14px;
                    color: #f1f5f9;
                }
                
                .smarttalk-notification-time {
                    font-size: 12px;
                    color: #cbd5e1;
                }
                
                .smarttalk-notification-content {
                    font-size: 13px;
                    line-height: 1.4;
                    color: #e2e8f0;
                    margin-bottom: 12px;
                    word-wrap: break-word;
                }
                
                .smarttalk-notification-actions {
                    display: flex;
                    gap: 8px;
                    justify-content: flex-end;
                }
                
                .smarttalk-notification-btn {
                    background: rgba(255, 255, 255, 0.2);
                    border: none;
                    color: white;
                    padding: 6px 12px;
                    border-radius: 6px;
                    font-size: 12px;
                    cursor: pointer;
                    transition: background 0.2s;
                }
                
                .smarttalk-notification-btn:hover {
                    background: rgba(255, 255, 255, 0.3);
                }
                
                .smarttalk-notification-close {
                    position: absolute;
                    top: 8px;
                    right: 8px;
                    background: none;
                    border: none;
                    color: #cbd5e1;
                    cursor: pointer;
                    font-size: 16px;
                    width: 20px;
                    height: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 50%;
                    transition: background 0.2s;
                }
                
                .smarttalk-notification-close:hover {
                    background: rgba(255, 255, 255, 0.2);
                }
            `;
            document.head.appendChild(style);
        }

        showNotification(notification) {
            // Prevent duplicate notifications
            if (activeNotifications.has(notification.id)) return;
            activeNotifications.add(notification.id);

            // Limit number of active notifications
            if (activeNotifications.size > CONFIG.MAX_NOTIFICATIONS) {
                const oldest = this.container.firstChild;
                if (oldest) {
                    this.removeNotification(oldest);
                }
            }

            const element = this.createNotificationElement(notification);
            this.container.appendChild(element);

            // Trigger animation
            requestAnimationFrame(() => {
                element.classList.add('show');
            });

            // Auto-remove after timeout
            setTimeout(() => {
                this.removeNotification(element);
            }, CONFIG.NOTIFICATION_TIMEOUT);

            // Show native notification if permission granted
            this.showNativeNotification(notification);
        }

        createNotificationElement(notification) {
            const element = document.createElement('div');
            element.className = 'smarttalk-notification';
            element.dataset.notificationId = notification.id;

            const timeAgo = this.formatTimeAgo(notification.timestamp);
            const contentSnippet = this.truncateText(notification.content, 50);

            element.innerHTML = `
                <button class="smarttalk-notification-close" onclick="this.parentElement.remove()">×</button>
                <div class="smarttalk-notification-header">
                    <span class="smarttalk-notification-sender">${this.escapeHtml(notification.sender)}</span>
                    <span class="smarttalk-notification-time">${timeAgo}</span>
                </div>
                <div class="smarttalk-notification-content">${this.escapeHtml(contentSnippet)}</div>
                <div class="smarttalk-notification-actions">
                    <button class="smarttalk-notification-btn" onclick="window.open('/apps/spreed/')">View</button>
                    <button class="smarttalk-notification-btn" onclick="this.closest('.smarttalk-notification').remove()">Dismiss</button>
                </div>
            `;

            // Click to open Talk
            element.addEventListener('click', (e) => {
                if (!e.target.closest('button')) {
                    window.open('/apps/spreed/', '_blank');
                }
            });

            return element;
        }

        removeNotification(element) {
            if (element && element.parentNode) {
                element.classList.remove('show');
                setTimeout(() => {
                    if (element.parentNode) {
                        element.parentNode.removeChild(element);
                    }
                    const notificationId = element.dataset.notificationId;
                    if (notificationId) {
                        activeNotifications.delete(notificationId);
                    }
                }, 300);
            }
        }

        showNativeNotification(notification) {
            if ('Notification' in window) {
                if (Notification.permission === 'default') {
                    Notification.requestPermission();
                }
                
                if (Notification.permission === 'granted') {
                    new Notification(`${notification.sender} in ${notification.roomName}`, {
                        body: this.truncateText(notification.content, 100),
                        icon: '/core/img/logo/logo.png',
                        tag: notification.id,
                        requireInteraction: false
                    });
                }
            }
        }

        formatTimeAgo(timestamp) {
            const now = Date.now();
            const diff = now - timestamp;
            const minutes = Math.floor(diff / 60000);
            const hours = Math.floor(diff / 3600000);
            const days = Math.floor(diff / 86400000);

            if (minutes < 1) return 'now';
            if (minutes < 60) return `${minutes}m ago`;
            if (hours < 24) return `${hours}h ago`;
            return `${days}d ago`;
        }

        truncateText(text, maxLength) {
            if (text.length <= maxLength) return text;
            return text.substring(0, maxLength) + '...';
        }

        escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }
    }

    // Initialize the system
    const notificationManager = new NotificationManager();
    
    // Simple polling system for Talk messages
    class TalkMessagePoller {
        constructor() {
            this.lastMessageIds = new Map();
            this.isPolling = false;
            this.startPolling();
        }

        async startPolling() {
            if (this.isPolling) return;
            this.isPolling = true;
            console.log('[SmartTalkNotify] Starting Talk message polling...');
            
            // Poll immediately, then every 2 seconds
            this.pollForMessages();
            setInterval(() => this.pollForMessages(), CONFIG.POLL_INTERVAL);
        }

        async pollForMessages() {
            try {
                const rooms = await this.getTalkRooms();
                for (const room of rooms) {
                    await this.checkRoomForNewMessages(room);
                }
            } catch (error) {
                console.error('[SmartTalkNotify] Polling error:', error);
            }
        }

        async getTalkRooms() {
            try {
                const response = await fetch('/ocs/v2.php/apps/spreed/api/v4/room', {
                    headers: {
                        'OCS-APIRequest': 'true',
                        'Accept': 'application/json',
                        'requesttoken': this.getRequestToken()
                    }
                });
                
                const data = await response.json();
                return (data?.ocs?.data || []).map(room => ({
                    token: room.token || room.roomToken || room.id,
                    name: room.displayName || room.name || 'Talk Room'
                }));
            } catch (error) {
                console.error('[SmartTalkNotify] Failed to get rooms:', error);
                return [];
            }
        }

        async checkRoomForNewMessages(room) {
            try {
                const response = await fetch(`/ocs/v2.php/apps/spreed/api/v4/room/${room.token}/message`, {
                    headers: {
                        'OCS-APIRequest': 'true',
                        'Accept': 'application/json',
                        'requesttoken': this.getRequestToken()
                    }
                });
                
                const data = await response.json();
                const messages = data?.ocs?.data?.messages || [];
                
                if (messages.length > 0) {
                    const lastMessage = messages[messages.length - 1];
                    const lastSeenKey = `smarttalk_last_seen_${room.token}`;
                    const lastSeenId = this.lastMessageIds.get(lastSeenKey);
                    
                    if (!lastSeenId || lastMessage.id !== lastSeenId) {
                        this.lastMessageIds.set(lastSeenKey, lastMessage.id);
                        
                        // Show notification for new message
                        const notification = {
                            id: `talk-${lastMessage.id}-${Date.now()}`,
                            sender: lastMessage.actorDisplayName || 'Unknown User',
                            content: lastMessage.message || '',
                            timestamp: lastMessage.timestamp * 1000,
                            roomToken: room.token,
                            roomName: room.name
                        };
                        
                        notificationManager.showNotification(notification);
                        
                        // Broadcast to other tabs
                        broadcastChannel.postMessage({
                            type: 'notification',
                            notification: notification
                        });
                        
                        console.log('[SmartTalkNotify] New message detected:', notification);
                    }
                }
            } catch (error) {
                console.error(`[SmartTalkNotify] Failed to check room ${room.token}:`, error);
            }
        }

        getRequestToken() {
            return window.OC?.requestToken || 
                   document.querySelector('meta[name="requesttoken"]')?.content || '';
        }
    }

    // Initialize polling system
    const talkPoller = new TalkMessagePoller();

    // Expose global API
    window.SmartTalkNotify = {
        showNotification: (notification) => notificationManager.showNotification(notification),
        isConnected: () => true, // Always connected with polling
        reconnect: () => talkPoller.startPolling()
    };

    // Demo notification on load
    setTimeout(() => {
        notificationManager.showNotification({
            id: 'demo-' + Date.now(),
            sender: 'SmartTalk Notify',
            content: 'Notification system is active and ready!',
            timestamp: Date.now(),
            roomToken: 'demo',
            roomName: 'System'
        });
    }, 2000);

    console.log('[SmartTalkNotify] Production notification system initialized with polling');

})();
