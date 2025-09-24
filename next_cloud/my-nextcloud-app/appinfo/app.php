<?php
// Minimal bootstrap: enqueue widget bundle globally so it appears on Dashboard and other pages
\OCP\Util::addScript('my-nextcloud-app', 'main.bundle');
// Inject SmartTalk floating widget (requested)
\OCP\Util::addScript('my-nextcloud-app', 'inject-smarttalk');
// Inject SmartTalk notification system
\OCP\Util::addScript('my-nextcloud-app', 'smarttalk-inject');
// Add NextTalk notifier for top-right popups
\OCP\Util::addScript('my-nextcloud-app', 'notify-nexttalk');
// Add test notifications system
\OCP\Util::addScript('my-nextcloud-app', 'test-notifications');
// React SmartTalk container UI (disabled)
// \OCP\Util::addStyle('my-nextcloud-app', 'smarttalk-react.bundle');
// \OCP\Util::addScript('my-nextcloud-app', 'smarttalk-react.bundle');


