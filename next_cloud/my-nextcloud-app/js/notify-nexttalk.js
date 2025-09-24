/* Lightweight Nextcloud Talk notifier (top-right popups)
 * Polls Talk OCS API for new messages across rooms and shows toast popups.
 */
(function nextTalkNotifier(){
    if (window.__nextTalkNotifier) return; window.__nextTalkNotifier = true;
    // Ensure only one tab does polling using BroadcastChannel fallback to localStorage
    var channelName = 'nexttalk-notifier-channel';
    var bc = null;
    try { bc = new BroadcastChannel(channelName); } catch(e){}
    var isLeader = false;
    function electLeader(){
        var key = 'nexttalk_notifier_leader';
        var now = Date.now();
        try {
            var record = JSON.parse(localStorage.getItem(key) || '{}');
            if (!record.ts || (now - record.ts) > 8000) {
                localStorage.setItem(key, JSON.stringify({ ts: now, id: Math.random() }));
                isLeader = true;
            } else {
                isLeader = false;
            }
        } catch { isLeader = true; }
    }
    electLeader();
    setInterval(electLeader, 5000);
	const getRequestToken = () => (window?.OC?.requestToken) || (document.querySelector('head meta[name="requesttoken"]')?.getAttribute('content') || '');
	const ocsHeaders = () => ({ 'OCS-APIRequest': 'true', 'Accept': 'application/json', 'requesttoken': getRequestToken() });
	const storeKey = 'nexttalk_last_seen_by_room';
	let lastSeen = {};
	try { lastSeen = JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch {}

	function showToast(text){
		let el = document.getElementById('nexttalk-topright-toast');
		if (!el){
			el = document.createElement('div');
			el.id = 'nexttalk-topright-toast';
			Object.assign(el.style, { position:'fixed', right:'20px', top:'20px',
				background:'rgba(20,20,25,.96)', color:'#fff', padding:'12px 16px', borderRadius:'12px',
				zIndex:100000, boxShadow:'0 12px 32px rgba(0,0,0,.35)', maxWidth:'380px',
				fontFamily:'system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, sans-serif' });
			el.style.cursor = 'pointer';
			el.onclick = () => { el.style.opacity = '0'; };
			document.body.appendChild(el);
		}
		el.textContent = text;
		el.style.opacity = '0.95';
		setTimeout(()=>{ el.style.opacity = '0'; }, 4000);
	}
	// Web Notifications across tabs (mirrors the toast)
	async function notifyNative(title, body){
		try {
			if (!('Notification' in window)) return;
			if (Notification.permission === 'default') await Notification.requestPermission();
			if (Notification.permission === 'granted') new Notification(title, { body });
		} catch {}
	}

	async function getRooms(){
		const res = await fetch('/ocs/v2.php/apps/spreed/api/v4/room', { headers: ocsHeaders() });
		const json = await res.json().catch(()=>({}));
		return (json?.ocs?.data || []).map(r => ({ token: r.token || r.roomToken || r.id, name: r.displayName || r.name || 'Room' }));
	}

	async function checkRoom(room){
		if (!room.token) return;
		const url = `/ocs/v2.php/apps/spreed/api/v4/room/${encodeURIComponent(room.token)}/message`;
		const res = await fetch(url, { headers: ocsHeaders() });
		const json = await res.json().catch(()=>({}));
		const msgs = json?.ocs?.data?.messages || [];
		if (!msgs.length) return;
		const last = msgs[msgs.length - 1];
		const prev = lastSeen[room.token] || 0;
		if ((last.id || last.timestamp || 0) !== prev){
			if (prev){
				const snippet = (last.message || last.body || '').slice(0, 160);
				const title = room.name || 'Talk';
				showToast(`${title}: ${snippet}`);
				notifyNative(title, snippet);
			}
			lastSeen[room.token] = last.id || last.timestamp || 0;
			localStorage.setItem(storeKey, JSON.stringify(lastSeen));
		}
	}

    async function tick(){
		try {
            if (isLeader) {
                const rooms = await getRooms();
                await Promise.all(rooms.map(checkRoom));
                try { bc && bc.postMessage({ type: 'pong' }); } catch {}
            }
		} catch {}
	}

	// Faster initial checks, then back off
    let interval = 2000;
    const runner = async () => { await tick(); setTimeout(runner, interval); interval = Math.min(7000, interval + 1000); };
	runner();

	// Demo toast to prove notifier is active immediately
	try {
		setTimeout(() => {
			showToast('Notifications active');
			if ('Notification' in window && Notification.permission === 'default') {
				Notification.requestPermission().catch(() => {});
			}
		}, 900);
	} catch {}

	// Also trigger on DOM changes in Talk pages to catch instant updates
	try {
		const obs = new MutationObserver(() => { tick(); });
		obs.observe(document.body, { childList: true, subtree: true });
	} catch {}
})();


