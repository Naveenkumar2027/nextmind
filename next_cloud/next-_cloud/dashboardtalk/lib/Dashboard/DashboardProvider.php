<?php

declare(strict_types=1);

namespace OCA\DashboardTalk\Dashboard;

use OCP\Dashboard\IWidget;
use OCP\Dashboard\IWidgetManager;
use OCP\Dashboard\Model\IWidgetRequest;
use OCP\Dashboard\Model\WidgetItems;
use OCP\IL10N;

class DashboardProvider implements IWidgetManager {
	private IL10N $l10n;

	public function __construct(IL10N $l10n) {
		$this->l10n = $l10n;
	}

	public function getId(): string {
		return 'dashboardtalk_widget';
	}

	public function getName(): string {
		return (string) $this->l10n->t('Talk Messages');
	}

	public function getDescription(): string {
		return (string) $this->l10n->t('A dashboard widget to display recent Talk messages');
	}

	public function getIconClass(): string {
		return 'icon-talk';
	}

	public function isEnabled(): bool {
		return true;
	}

	public function loadWidget(IWidgetRequest $request): IWidget {
		return new class($this->l10n) implements IWidget {
			private IL10N $l10n;
			public function __construct(IL10N $l10n) { $this->l10n = $l10n; }
			public function getId(): string { return 'dashboardtalk_widget'; }
			public function getTitle(): string { return (string)$this->l10n->t('Smart Talk - AI Chat & Groups'); }
			public function getOrder(): int { return 10; }
			public function getIconClass(): string { return 'icon-talk'; }
			public function getUrl(): ?string { return null; }
			public function load(): void {}
			public function getItems(string $userId, ?string $since = null, int $limit = 7): WidgetItems { return new WidgetItems([]); }
			public function getSearchResult(string $search, string $userId, int $limit = 7): WidgetItems { return new WidgetItems([]); }
			public function getContent(): string {
				return '<div id="dashboard-talk-widget" style="width:100%;height:500px;"></div>';
			}
		};
	}

    public function getScript(IWidget $widget): string {
        return '';
    }
}
