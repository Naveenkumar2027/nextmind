/**
 * Test Notifications - Direct injection for testing
 * This script provides immediate testing capabilities
 */

(function() {
    'use strict';
    
    if (window.__TestNotificationsLoaded) return;
    window.__TestNotificationsLoaded = true;

    console.log('[TestNotifications] Loading test system...');

    // Test notification function
    function testNotification() {
        if (window.SmartTalkNotify) {
            window.SmartTalkNotify.testNotification();
            console.log('[TestNotifications] Test notification sent via SmartTalk API');
        } else {
            console.log('[TestNotifications] SmartTalk Notify not available');
        }
    }

    // Test Talk API
    async function testTalkAPI() {
        try {
            console.log('[TestNotifications] Testing Talk API...');
            
            const response = await fetch('/ocs/v2.php/apps/spreed/api/v4/room', {
                headers: {
                    'OCS-APIRequest': 'true',
                    'Accept': 'application/json',
                    'requesttoken': window.OC?.requestToken || document.querySelector('meta[name="requesttoken"]')?.content || ''
                }
            });
            
            const data = await response.json();
            const rooms = data?.ocs?.data || [];
            
            console.log(`[TestNotifications] Talk API working! Found ${rooms.length} rooms`);
            
            rooms.forEach(room => {
                console.log(`[TestNotifications] Room: ${room.displayName || room.name} (${room.token})`);
            });
            
            return rooms;
        } catch (error) {
            console.error('[TestNotifications] Talk API error:', error);
            return [];
        }
    }

    // Test message detection
    async function testMessageDetection() {
        const rooms = await testTalkAPI();
        
        for (const room of rooms) {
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
                
                console.log(`[TestNotifications] Room "${room.displayName || room.name}" has ${messages.length} messages`);
                
                if (messages.length > 0) {
                    const lastMessage = messages[messages.length - 1];
                    console.log(`[TestNotifications] Last message: "${lastMessage.message || 'No content'}" by ${lastMessage.actorDisplayName || lastMessage.actorId || 'Unknown'}`);
                }
            } catch (error) {
                console.error(`[TestNotifications] Error checking room ${room.token}:`, error);
            }
        }
    }

    // Expose test functions globally
    window.TestNotifications = {
        testNotification: testNotification,
        testTalkAPI: testTalkAPI,
        testMessageDetection: testMessageDetection,
        runAllTests: async () => {
            console.log('[TestNotifications] Running all tests...');
            testNotification();
            await testTalkAPI();
            await testMessageDetection();
            console.log('[TestNotifications] All tests complete!');
        }
    };

    // Auto-run tests after a delay
    setTimeout(() => {
        console.log('[TestNotifications] Auto-running tests...');
        window.TestNotifications.runAllTests();
    }, 3000);

    console.log('[TestNotifications] Test system loaded! Available commands:');
    console.log('  TestNotifications.testNotification() - Send test notification');
    console.log('  TestNotifications.testTalkAPI() - Test Talk API access');
    console.log('  TestNotifications.testMessageDetection() - Test message detection');
    console.log('  TestNotifications.runAllTests() - Run all tests');

})();
