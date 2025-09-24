<?php
/**
 * Database migration for Smart Talk
 */

namespace OCA\DashboardTalk\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

class Version000000Date20240913000000 extends SimpleMigrationStep {
    public function changeSchema(IOutput $output, Closure $schemaClosure, array $options) {
        /** @var ISchemaWrapper $schema */
        $schema = $schemaClosure();
        // No-op schema migration to satisfy Nextcloud migrator
        return $schema;
    }
}


