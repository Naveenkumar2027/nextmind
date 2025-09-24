// Debug script for SmartTalk Notifications
// Run this in the browser console on any Nextcloud page

console.log('🔍 SmartTalk Notification Debug Script');
console.log('=====================================');

// Check if SmartTalk Notify is loaded
if (window.SmartTalkNotify) {
    console.log('✅ SmartTalk Notify is loaded');
    console.log('Status:', window.SmartTalkNotify.isConnected() ? 'Connected' : 'Disconnected');
} else {
    console.log('❌ SmartTalk Notify not found');
}

// Check for the notification script
const script = document.querySelector('script[src*="smarttalknotify"]');
if (script) {
    console.log('✅ SmartTalk Notify script found:', script.src);
} else {
    console.log('❌ SmartTalk Notify script not found');
}

// Check for notification container
const container = document.getElementById('smarttalk-notifications');
if (container) {
    console.log('✅ Notification container found');
} else {
    console.log('❌ Notification container not found');
}

// Test notification function
function testNotification() {
    if (window.SmartTalkNotify) {
        window.SmartTalkNotify.showNotification({
            id: 'debug-' + Date.now(),
            sender: 'Debug Test',
            content: 'This is a test notification from the debug script',
            timestamp: Date.now(),
            roomToken: 'debug',
            roomName: 'Debug Room'
        });
        console.log('✅ Test notification sent');
    } else {
        console.log('❌ Cannot send test notification - SmartTalk Notify not available');
    }
}

// Test Talk API access
async function testTalkAPI() {
    try {
        const response = await fetch('/ocs/v2.php/apps/spreed/api/v4/room', {
            headers: {
                'OCS-APIRequest': 'true',
                'Accept': 'application/json',
                'requesttoken': window.OC?.requestToken || document.querySelector('meta[name="requesttoken"]')?.content || ''
            }
        });
        
        const data = await response.json();
        console.log('✅ Talk API accessible, found', data?.ocs?.data?.length || 0, 'rooms');
        return data?.ocs?.data || [];
    } catch (error) {
        console.log('❌ Talk API error:', error);
        return [];
    }
}

// Check for existing notifications
function checkExistingNotifications() {
    const notifications = document.querySelectorAll('.smarttalk-notification');
    console.log('📊 Current notifications on page:', notifications.length);
    notifications.forEach((notif, index) => {
        console.log(`  ${index + 1}. ${notif.textContent.substring(0, 50)}...`);
    });
}

// Run all checks
console.log('\n🔧 Running diagnostics...');
testTalkAPI().then(rooms => {
    console.log('📋 Available Talk rooms:', rooms.map(r => r.displayName || r.name));
});

checkExistingNotifications();

console.log('\n🧪 Available test functions:');
console.log('  testNotification() - Send a test notification');
console.log('  testTalkAPI() - Test Talk API access');
console.log('  checkExistingNotifications() - Count current notifications');

// Auto-test notification
setTimeout(() => {
    console.log('\n🚀 Auto-testing notification in 2 seconds...');
    testNotification();
}, 2000);
