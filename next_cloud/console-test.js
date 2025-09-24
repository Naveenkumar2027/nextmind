// SmartTalk Console Test Script
// Copy and paste this into the browser console on any Nextcloud page

console.log('🚀 SmartTalk Console Test Starting...');

// Check if SmartTalk is loaded
if (window.SmartTalkNotify) {
    console.log('✅ SmartTalk Notify is loaded!');
    console.log('Available methods:', Object.keys(window.SmartTalkNotify));
    
    // Test notification
    console.log('🧪 Testing notification...');
    window.SmartTalkNotify.testNotification();
    
    // Force poll for messages
    console.log('🔄 Forcing message poll...');
    window.SmartTalkNotify.forcePoll();
    
    // Check last seen IDs
    const lastSeenIds = window.SmartTalkNotify.getLastSeenIds();
    console.log('📊 Last seen message IDs:', lastSeenIds);
    
    // Test Talk API directly
    console.log('🔍 Testing Talk API...');
    fetch('/ocs/v2.php/apps/spreed/api/v4/room', {
        headers: {
            'OCS-APIRequest': 'true',
            'Accept': 'application/json',
            'requesttoken': window.OC?.requestToken || document.querySelector('meta[name="requesttoken"]')?.content || ''
        }
    })
    .then(response => response.json())
    .then(data => {
        const rooms = data?.ocs?.data || [];
        console.log(`✅ Talk API working! Found ${rooms.length} rooms:`);
        rooms.forEach(room => {
            console.log(`  - ${room.displayName || room.name} (${room.token})`);
        });
        
        // Test each room for messages
        rooms.forEach(async (room) => {
            try {
                const response = await fetch(`/ocs/v2.php/apps/spreed/api/v4/room/${room.token}/message`, {
                    headers: {
                        'OCS-APIRequest': 'true',
                        'Accept': 'application/json',
                        'requesttoken': window.OC?.requestToken || document.querySelector('meta[name="requesttoken"]')?.content || ''
                    }
                });
                const data = await response.json();
                const messages = data?.ocs?.data?.messages || [];
                console.log(`📝 Room "${room.displayName || room.name}" has ${messages.length} messages`);
                
                if (messages.length > 0) {
                    const lastMessage = messages[messages.length - 1];
                    console.log(`  Last message: "${lastMessage.message || 'No content'}" by ${lastMessage.actorDisplayName || lastMessage.actorId || 'Unknown'}`);
                }
            } catch (error) {
                console.error(`❌ Error checking room ${room.token}:`, error);
            }
        });
    })
    .catch(error => {
        console.error('❌ Talk API error:', error);
    });
    
} else {
    console.log('❌ SmartTalk Notify not found!');
    console.log('Make sure you are on a Nextcloud page and the app is enabled.');
    
    // Check if we're on a Nextcloud page
    if (window.OC) {
        console.log('✅ Nextcloud detected, but SmartTalk not loaded');
        console.log('Try refreshing the page or check if the app is enabled');
    } else {
        console.log('❌ Not on a Nextcloud page - go to http://localhost:8080');
    }
}

console.log('🏁 SmartTalk Console Test Complete!');
