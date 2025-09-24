<?php
declare(strict_types=1);

namespace OCA\Talk\Listener;

use OCP\AppFramework\Http\Events\BeforeTemplateRenderedEvent;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Util;

class NotifyTopRightLoader implements IEventListener {
    public function handle(Event ): void {
        if (!( instanceof BeforeTemplateRenderedEvent)) {
            return;
        }
        Util::addScript('spreed', 'notify-topright');
    }
}
