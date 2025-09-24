// Dynamically load SmartTalk scripts from mounted custom_apps/smarttalk without enabling the app
(function loadSmartTalk() {
	if (window.__smartTalkInjected) return; window.__smartTalkInjected = true;
	function appendScript(src) {
		var s = document.createElement('script');
		s.src = src;
		s.async = false;
		document.head.appendChild(s);
	}
	var base = '/custom_apps/smarttalk/js';
	appendScript(base + '/global-smart-talk-v2.js');
	appendScript(base + '/smart-talk-widget.js');
	appendScript(base + '/global-inject.js');
})();



