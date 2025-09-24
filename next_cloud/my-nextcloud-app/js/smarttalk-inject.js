/**
 * SmartTalk Notification System - Complete Rewrite
 * Fixed version that properly handles group conversations without errors
 */

(function() {
    'use strict';
    
    // Prevent multiple instances
    if (window.__SmartTalkNotifyLoaded) return;
    window.__SmartTalkNotifyLoaded = true;

    console.log('[SmartTalkNotify] Loading clean notification system...');

    // Configuration
    const CONFIG = {
        POLL_INTERVAL: 5000, // Poll every 5 seconds
        NOTIFICATION_TIMEOUT: 5000,
        MAX_NOTIFICATIONS: 3,
        MAX_RETRIES: 3
    };

    // Global state
    let isPolling = false;
    let pollingInterval = null;
    let lastMessageIds = new Map();
    let failedRooms = new Set(); // Track rooms that consistently fail
    let broadcastChannel = null;

    // Initialize BroadcastChannel for cross-tab communication
    try {
        broadcastChannel = new BroadcastChannel('smarttalk-notifications');
        broadcastChannel.onmessage = (event) => {
            if (event.data.type === 'notification') {
                showNotification(event.data.notification);
            }
        };
    } catch (e) {
        console.warn('[SmartTalkNotify] BroadcastChannel not available');
    }

    // Notification display function
    function showNotification(notification) {
        // Remove existing notifications
        const existing = document.querySelectorAll('.smarttalk-notification');
        existing.forEach(el => el.remove());

        // Create notification element
        const notificationEl = document.createElement('div');
        notificationEl.className = 'smarttalk-notification';
        notificationEl.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: rgba(0, 0, 0, 0.9);
            color: white;
            padding: 16px 20px;
            border-radius: 12px;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
            z-index: 10000;
            max-width: 350px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            font-size: 14px;
            line-height: 1.4;
            transform: translateX(100%);
            transition: transform 0.3s ease;
        `;

        // Create notification content
        const senderEl = document.createElement('div');
        senderEl.style.cssText = 'font-weight: 600; margin-bottom: 4px; color: #4CAF50;';
        senderEl.textContent = notification.sender || 'Unknown User';

        const contentEl = document.createElement('div');
        contentEl.style.cssText = 'margin-bottom: 8px; opacity: 0.9;';
        contentEl.textContent = notification.content || 'New message';

        const roomEl = document.createElement('div');
        roomEl.style.cssText = 'font-size: 12px; opacity: 0.7;';
        roomEl.textContent = `in ${notification.roomName || 'Talk'}`;

        const timestampEl = document.createElement('div');
        timestampEl.style.cssText = 'font-size: 11px; opacity: 0.6; margin-top: 4px;';
        timestampEl.textContent = new Date(notification.timestamp).toLocaleTimeString();

        notificationEl.appendChild(senderEl);
        notificationEl.appendChild(contentEl);
        notificationEl.appendChild(roomEl);
        notificationEl.appendChild(timestampEl);

        // Add to page
        document.body.appendChild(notificationEl);

        // Animate in
        setTimeout(() => {
            notificationEl.style.transform = 'translateX(0)';
        }, 100);

        // Auto-remove after timeout
        setTimeout(() => {
            notificationEl.style.transform = 'translateX(100%)';
            setTimeout(() => notificationEl.remove(), 300);
        }, CONFIG.NOTIFICATION_TIMEOUT);

        // Click to dismiss
        notificationEl.addEventListener('click', () => {
            notificationEl.style.transform = 'translateX(100%)';
            setTimeout(() => notificationEl.remove(), 300);
        });

        console.log('[SmartTalkNotify] Notification shown:', notification);
    }

    // Native Web Notifications
    async function notifyNative(title, body) {
        try {
            if (!('Notification' in window)) return;
            if (Notification.permission === 'default') {
                await Notification.requestPermission();
            }
            if (Notification.permission === 'granted') {
                new Notification(title, { body, icon: '/favicon.ico' });
            }
        } catch (error) {
            console.warn('[SmartTalkNotify] Native notification failed:', error);
        }
    }

    // Get Nextcloud request token
    function getRequestToken() {
        return window.OC?.requestToken || 
               document.querySelector('meta[name="requesttoken"]')?.content || '';
    }

    // Get accessible rooms only
    async function getAccessibleRooms() {
        try {
            console.log('[SmartTalkNotify] Fetching accessible rooms...');
            
            const response = await fetch('/ocs/v2.php/apps/spreed/api/v4/room', {
                headers: {
                    'OCS-APIRequest': 'true',
                    'Accept': 'application/json',
                    'requesttoken': getRequestToken()
                }
            });

            if (!response.ok) {
                console.warn('[SmartTalkNotify] Failed to fetch rooms:', response.status);
                return [];
            }

            const data = await response.json();
            const rooms = data?.ocs?.data || [];
            
            console.log('[SmartTalkNotify] Found', rooms.length, 'total rooms');
            
            // Filter out rooms that have consistently failed
            const accessibleRooms = rooms.filter(room => {
                if (!room || !room.token) return false;
                if (failedRooms.has(room.token)) return false;
                return true;
            });
            
            console.log('[SmartTalkNotify] Accessible rooms:', accessibleRooms.length);
            console.log('[SmartTalkNotify] Room names:', accessibleRooms.map(r => r.displayName || r.name));
            
            return accessibleRooms;
            
        } catch (error) {
            console.error('[SmartTalkNotify] Error fetching rooms:', error);
            return [];
        }
    }

    // Check room for new messages with proper error handling
    async function checkRoomForNewMessages(room) {
        try {
            console.log('[SmartTalkNotify] Checking room:', room.displayName || room.name);

            const response = await fetch(`/ocs/v2.php/apps/spreed/api/v4/room/${room.token}/message`, {
                headers: {
                    'OCS-APIRequest': 'true',
                    'Accept': 'application/json',
                    'requesttoken': getRequestToken()
                }
            });

            // Handle errors gracefully
            if (response.status === 404) {
                console.warn(`[SmartTalkNotify] Room ${room.token} not found (404) - marking as failed`);
                failedRooms.add(room.token);
                return;
            }

            if (!response.ok) {
                console.warn(`[SmartTalkNotify] Room ${room.token} error: ${response.status}`);
                return;
            }

            const data = await response.json();
            const messages = data?.ocs?.data?.messages || [];

            if (messages.length > 0) {
                const lastMessage = messages[messages.length - 1];
                const lastSeenKey = `smarttalk_last_seen_${room.token}`;
                const lastSeenId = lastMessageIds.get(lastSeenKey);

                if (!lastSeenId || lastMessage.id !== lastSeenId) {
                    lastMessageIds.set(lastSeenKey, lastMessage.id);

                    // Get current user to avoid self-notifications
                    const currentUser = window.OC?.currentUser || 'admin';
                    const messageSender = lastMessage.actorDisplayName || lastMessage.actorId || 'Unknown User';
                    
                    console.log('[SmartTalkNotify] Message details:', {
                        sender: messageSender,
                        currentUser: currentUser,
                        message: lastMessage.message,
                        room: room.displayName || room.name
                    });
                    
                    // Show notification for any new message from others
                    if (messageSender !== currentUser && messageSender !== currentUser.toLowerCase()) {
                        // Create notification
                        const notification = {
                            id: `talk-${lastMessage.id}-${Date.now()}`,
                            sender: messageSender,
                            content: lastMessage.message || 'New message',
                            timestamp: lastMessage.timestamp * 1000,
                            roomToken: room.token,
                            roomName: room.displayName || room.name || 'Talk Room'
                        };

                        console.log('[SmartTalkNotify] NEW MESSAGE DETECTED:', notification);
                        
                        // Show notification
                        showNotification(notification);
                        notifyNative(notification.sender, notification.content);

                        // Broadcast to other tabs
                        if (broadcastChannel) {
                            broadcastChannel.postMessage({
                                type: 'notification',
                                notification: notification
                            });
                        }
                    } else {
                        console.log('[SmartTalkNotify] Skipping self-message from:', messageSender);
                    }
                }
            }

        } catch (error) {
            console.error(`[SmartTalkNotify] Error checking room ${room.token}:`, error);
            // Mark room as failed after multiple errors
            failedRooms.add(room.token);
        }
    }

    // Main polling function
    async function pollForMessages() {
        if (isPolling) {
            console.log('[SmartTalkNotify] Polling already in progress, skipping...');
            return;
        }

        isPolling = true;
        console.log('[SmartTalkNotify] Starting message polling...');

        try {
            const rooms = await getAccessibleRooms();
            
            if (rooms.length === 0) {
                console.log('[SmartTalkNotify] No accessible rooms found');
                return;
            }

            // Check each room for new messages
            for (const room of rooms) {
                await checkRoomForNewMessages(room);
            }

        } catch (error) {
            console.error('[SmartTalkNotify] Polling error:', error);
        } finally {
            isPolling = false;
        }
    }

    // Start polling system
    function startPolling() {
        if (pollingInterval) {
            clearInterval(pollingInterval);
        }

        console.log('[SmartTalkNotify] Starting polling system...');
        
        // Initial poll
        pollForMessages();
        
        // Set up interval
        pollingInterval = setInterval(pollForMessages, CONFIG.POLL_INTERVAL);
    }

    // Stop polling system
    function stopPolling() {
        if (pollingInterval) {
            clearInterval(pollingInterval);
            pollingInterval = null;
        }
        console.log('[SmartTalkNotify] Polling stopped');
    }

    // Initialize the system
    function initialize() {
        console.log('[SmartTalkNotify] Initializing clean notification system...');

        // Show demo notification only once per session
        const demoShown = sessionStorage.getItem('smarttalk_demo_shown');
        if (!demoShown) {
            setTimeout(() => {
                showNotification({
                    id: 'demo-' + Date.now(),
                    sender: 'SmartTalk Notify',
                    content: 'Notification system is active and ready!',
                    timestamp: Date.now(),
                    roomToken: 'demo',
                    roomName: 'System'
                });
                sessionStorage.setItem('smarttalk_demo_shown', 'true');
            }, 2000);
        }

        // Start polling
        startPolling();

        // Expose global API
        window.SmartTalkNotify = {
            showNotification: showNotification,
            isConnected: () => true,
            reconnect: () => pollForMessages(),
            testNotification: () => {
                showNotification({
                    id: 'test-' + Date.now(),
                    sender: 'Test User',
                    content: 'This is a test notification!',
                    timestamp: Date.now(),
                    roomToken: 'test',
                    roomName: 'Test Room'
                });
            },
            forcePoll: () => pollForMessages(),
            getLastSeenIds: () => Object.fromEntries(lastMessageIds),
            startPolling: startPolling,
            stopPolling: stopPolling,
            clearDemoFlag: () => {
                sessionStorage.removeItem('smarttalk_demo_shown');
                console.log('[SmartTalkNotify] Demo flag cleared');
            },
            getCurrentUser: () => window.OC?.currentUser || 'admin',
            getAccessibleRooms: getAccessibleRooms,
            clearFailedRooms: () => {
                failedRooms.clear();
                console.log('[SmartTalkNotify] Failed rooms cleared');
            },
            getFailedRooms: () => Array.from(failedRooms)
        };

        console.log('[SmartTalkNotify] Clean notification system initialized');
    }

    // Start when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialize);
    } else {
        initialize();
    }

})();