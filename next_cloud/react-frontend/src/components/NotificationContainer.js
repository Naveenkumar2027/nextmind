import React from 'react';
import { useNotifications } from '../contexts/NotificationContext';
import NotificationToast from './NotificationToast';

const NotificationContainer = () => {
  const { notifications, removeNotification } = useNotifications();

  const handleView = (notification) => {
    // Open Nextcloud Talk in a new tab or focus existing tab
    const talkUrl = '/apps/spreed/';
    if (notification.roomToken) {
      window.open(`${talkUrl}#${notification.roomToken}`, '_blank');
    } else {
      window.open(talkUrl, '_blank');
    }
  };

  const handleRemove = (id) => {
    removeNotification(id);
  };

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 z-[2147483647] pointer-events-none">
      <div className="pointer-events-auto">
        {notifications.map((notification) => (
          <NotificationToast
            key={notification.id}
            notification={notification}
            onRemove={handleRemove}
            onView={handleView}
          />
        ))}
      </div>
    </div>
  );
};

export default NotificationContainer;
