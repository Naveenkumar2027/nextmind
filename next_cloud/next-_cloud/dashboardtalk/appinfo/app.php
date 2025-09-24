<?php
declare(strict_types=1);

use OCA\DashboardTalk\AppInfo\Application;

return [
    // App identifier must match appinfo/info.xml <id>
    'id' => 'dashboardtalk',

    // Register bootstrap application to hook routes, scripts, and migrations
    'bootstrap' => Application::class,

    // Optional metadata to align with Nextcloud expectations
    'namespace' => 'DashboardTalk',
    'types' => ['dashboard'],
];



