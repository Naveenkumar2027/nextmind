/**
 * SmartTalk Notify - Simple Version
 * This version focuses on reliability and immediate functionality
 */

console.log('[SmartTalkNotify] Loading simple notification system...');

// Global state
let isLoaded = false;
let lastMessageIds = new Map();
let notificationCount = 0;

// Configuration
const CONFIG = {
    POLL_INTERVAL: 3000, // Poll every 3 seconds
    NOTIFICATION_TIMEOUT: 5000,
    MAX_NOTIFICATIONS: 5
};

// BroadcastChannel for cross-tab sync
let broadcastChannel = null;
try {
    broadcastChannel = new BroadcastChannel('smarttalk-notifications');
    broadcastChannel.onmessage = (event) => {
        if (event.data.type === 'notification') {
            showNotification(event.data.notification);
        }
    };
} catch (e) {
    console.warn('[SmartTalkNotify] BroadcastChannel not supported');
}

// Show notification function
function showNotification(notification) {
    console.log('[SmartTalkNotify] Showing notification:', notification);
    
    // Create notification element
    const notificationEl = document.createElement('div');
    notificationEl.id = `smarttalk-notification-${notification.id}`;
    notificationEl.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 16px 20px;
        margin-bottom: 12px;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        max-width: 380px;
        min-width: 300px;
        cursor: pointer;
        transform: translateX(100%);
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        z-index: 100000;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    const timeAgo = formatTimeAgo(notification.timestamp);
    const contentSnippet = notification.content.length > 50 ? 
        notification.content.substring(0, 50) + '...' : notification.content;

    notificationEl.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <div style="display: flex; align-items: center; gap: 8px;">
                <div style="width: 8px; height: 8px; background: #4ade80; border-radius: 50%;"></div>
                <span style="font-weight: 600; font-size: 14px;">${escapeHtml(notification.sender)}</span>
            </div>
            <span style="font-size: 12px; color: #cbd5e1;">${timeAgo}</span>
        </div>
        <div style="margin-bottom: 12px;">
            <p style="font-size: 13px; line-height: 1.4; margin: 0;">${escapeHtml(contentSnippet)}</p>
            <p style="font-size: 11px; color: #cbd5e1; margin: 4px 0 0 0;">in ${escapeHtml(notification.roomName)}</p>
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 8px;">
            <button onclick="this.parentElement.parentElement.remove()" style="
                background: rgba(255, 255, 255, 0.2);
                border: none;
                color: white;
                padding: 6px 12px;
                border-radius: 6px;
                font-size: 12px;
                cursor: pointer;
            ">Dismiss</button>
        </div>
    `;

    // Add click handler
    notificationEl.addEventListener('click', () => {
        console.log('[SmartTalkNotify] Notification clicked:', notification.id);
        window.open('/apps/spreed/', '_blank');
        notificationEl.remove();
    });

    document.body.appendChild(notificationEl);

    // Trigger animation
    requestAnimationFrame(() => {
        notificationEl.style.transform = 'translateX(0)';
    });

    // Auto-remove after timeout
    setTimeout(() => {
        if (notificationEl.parentNode) {
            notificationEl.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notificationEl.parentNode) {
                    notificationEl.remove();
                }
            }, 300);
        }
    }, CONFIG.NOTIFICATION_TIMEOUT);

    // Show native notification
    if ('Notification' in window) {
        if (Notification.permission === 'default') {
            Notification.requestPermission();
        }
        if (Notification.permission === 'granted') {
            new Notification(`${notification.sender} in ${notification.roomName}`, {
                body: contentSnippet,
                icon: '/core/img/logo/logo.png'
            });
        }
    }
}

// Helper functions
function formatTimeAgo(timestamp) {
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

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getRequestToken() {
    return window.OC?.requestToken || 
           document.querySelector('meta[name="requesttoken"]')?.content || '';
}

// Polling system for Talk messages
async function pollForMessages() {
    try {
        const response = await fetch('/ocs/v2.php/apps/spreed/api/v4/room', {
            headers: {
                'OCS-APIRequest': 'true',
                'Accept': 'application/json',
                'requesttoken': getRequestToken()
            }
        });
        
        const data = await response.json();
        const rooms = data?.ocs?.data || [];
        
        for (const room of rooms) {
            await checkRoomForNewMessages(room);
        }
    } catch (error) {
        console.error('[SmartTalkNotify] Polling error:', error);
    }
}

async function checkRoomForNewMessages(room) {
    try {
        const response = await fetch(`/ocs/v2.php/apps/spreed/api/v4/room/${room.token}/message`, {
            headers: {
                'OCS-APIRequest': 'true',
                'Accept': 'application/json',
                'requesttoken': getRequestToken()
            }
        });
        
        const data = await response.json();
        const messages = data?.ocs?.data?.messages || [];
        
        if (messages.length > 0) {
            const lastMessage = messages[messages.length - 1];
            const lastSeenKey = `smarttalk_last_seen_${room.token}`;
            const lastSeenId = lastMessageIds.get(lastSeenKey);
            
            if (!lastSeenId || lastMessage.id !== lastSeenId) {
                lastMessageIds.set(lastSeenKey, lastMessage.id);
                
                // Show notification for new message
                const notification = {
                    id: `talk-${lastMessage.id}-${Date.now()}`,
                    sender: lastMessage.actorDisplayName || 'Unknown User',
                    content: lastMessage.message || '',
                    timestamp: lastMessage.timestamp * 1000,
                    roomToken: room.token,
                    roomName: room.displayName || room.name || 'Talk Room'
                };
                
                showNotification(notification);
                
                // Broadcast to other tabs
                if (broadcastChannel) {
                    broadcastChannel.postMessage({
                        type: 'notification',
                        notification: notification
                    });
                }
                
                console.log('[SmartTalkNotify] New message detected:', notification);
            }
        }
    } catch (error) {
        console.error(`[SmartTalkNotify] Failed to check room ${room.token}:`, error);
    }
}

// Initialize the system
function initialize() {
    if (isLoaded) return;
    isLoaded = true;
    
    console.log('[SmartTalkNotify] Initializing simple notification system...');
    
    // Start polling
    pollForMessages();
    setInterval(pollForMessages, CONFIG.POLL_INTERVAL);
    
    // Show demo notification
    setTimeout(() => {
        showNotification({
            id: 'demo-' + Date.now(),
            sender: 'SmartTalk Notify',
            content: 'Notification system is active and ready!',
            timestamp: Date.now(),
            roomToken: 'demo',
            roomName: 'System'
        });
    }, 2000);
    
    // Expose global API
    window.SmartTalkNotify = {
        showNotification: showNotification,
        isConnected: () => true,
        reconnect: () => pollForMessages()
    };
    
    console.log('[SmartTalkNotify] Simple notification system initialized');
}

// Start when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
} else {
    initialize();
}
