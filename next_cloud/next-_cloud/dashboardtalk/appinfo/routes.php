<?php
return [
	'routes' => [
		['name' => 'chat#sendMessage', 'url' => '/api/smart-talk/send', 'verb' => 'POST'],
		['name' => 'chat#getMessages', 'url' => '/api/smart-talk/messages', 'verb' => 'GET'],
		['name' => 'chat#createGroup', 'url' => '/api/smart-talk/groups', 'verb' => 'POST'],
		['name' => 'chat#getGroups', 'url' => '/api/smart-talk/groups', 'verb' => 'GET'],
	],
];


