<?php
/**
 * Smart Talk Application
 */

namespace OCA\DashboardTalk\AppInfo;

use OCP\AppFramework\App;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCP\AppFramework\Bootstrap\IBootstrap;
use OCP\AppFramework\Bootstrap\IRegistrationContext;
use OCA\DashboardTalk\Dashboard\DashboardProvider;
use OCP\IDBConnection;
use OCP\Migration\IRepairStep;
// Migration imports removed

class Application extends App implements IBootstrap {
    public const APP_ID = 'dashboardtalk';

    public function __construct() {
        parent::__construct(self::APP_ID);
    }

    public function register(IRegistrationContext $context): void {
        // Register routes (if any)
        Routes::register($context->getRouteContainer());

        // Register repair steps - removed for now to avoid migration issues
    }

    public function boot(IBootContext $context): void {
        // Add global script to all pages
        $this->addGlobalScript();
        
        // Run database migrations
        $this->runMigrations();
    }

    private function addGlobalScript(): void {
        // Load only Smart Talk scripts (floating widget + integrated)
        \OCP\Util::addScript(self::APP_ID, 'smart-talk-integrated');
        \OCP\Util::addScript(self::APP_ID, 'global-smart-talk-v2');
        // Do not inject dashboard-only widget here anymore
        // Load floating widget glassmorphism overrides
        \OCP\Util::addStyle(self::APP_ID, 'global-smart-talk-overrides');
    }

    private function runMigrations(): void {
        // Migrations removed for now to avoid issues
        // Database tables will be created when needed
    }
}