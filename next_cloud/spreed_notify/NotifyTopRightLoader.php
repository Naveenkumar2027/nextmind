<?php
declare(strict_types=1);

namespace OCA\Talk\Listener;

use OCP\AppFramework\Http\Events\BeforeTemplateRenderedEvent;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Util;

class NotifyTopRightLoader implements IEventListener {
	public function handle(Event $event): void {
		if (!($event instanceof BeforeTemplateRenderedEvent)) {
			return;
		}
		// Load our notifier on Talk pages
		Util::addScript('spreed', 'notify-topright');
	}
}

