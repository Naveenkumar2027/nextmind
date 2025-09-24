<?php
declare(strict_types=1);

namespace OCA\SmartTalkNotify\AppInfo;

use OCP\AppFramework\App;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCP\AppFramework\Bootstrap\IBootstrap;
use OCP\AppFramework\Bootstrap\IRegistrationContext;
use OCP\Util;

class Application extends App implements IBootstrap {
    public const APP_ID = 'smarttalknotify';

    public function __construct() {
        parent::__construct(self::APP_ID);
    }

    public function register(IRegistrationContext $context): void {
        // Register event listeners, services, etc.
    }

    public function boot(IBootContext $context): void {
        // Load notification system on all pages
        Util::addScript(self::APP_ID, 'smarttalknotify-simple');
        Util::addStyle(self::APP_ID, 'style');
    }
}
