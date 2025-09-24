import React, { useState, useEffect } from 'react';
import { XMarkIcon, EyeIcon, ClockIcon } from '@heroicons/react/24/outline';
import { clsx } from 'clsx';

const NotificationToast = ({ notification, onRemove, onView }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    // Trigger animation on mount
    const timer = setTimeout(() => setIsVisible(true), 100);
    return () => clearTimeout(timer);
  }, []);

  const formatTimeAgo = (timestamp) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  const truncateText = (text, maxLength) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  const handleRemove = () => {
    setIsVisible(false);
    setTimeout(() => onRemove(notification.id), 300);
  };

  const handleView = () => {
    onView(notification);
    handleRemove();
  };

  return (
    <div
      className={clsx(
        'relative bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-2xl max-w-sm min-w-80 p-4 mb-3 cursor-pointer transform transition-all duration-300 ease-out',
        isVisible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0',
        isHovered && 'scale-105 shadow-3xl'
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleView}
    >
      {/* Close button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          handleRemove();
        }}
        className="absolute top-2 right-2 p-1 rounded-full hover:bg-white/20 transition-colors"
      >
        <XMarkIcon className="w-4 h-4" />
      </button>

      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center space-x-2">
          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
          <span className="font-semibold text-sm text-blue-100">
            {notification.sender}
          </span>
        </div>
        <div className="flex items-center space-x-1 text-xs text-blue-200">
          <ClockIcon className="w-3 h-3" />
          <span>{formatTimeAgo(notification.timestamp)}</span>
        </div>
      </div>

      {/* Content */}
      <div className="mb-3">
        <p className="text-sm text-blue-50 leading-relaxed">
          {truncateText(notification.content, 80)}
        </p>
        {notification.roomName && (
          <p className="text-xs text-blue-300 mt-1">
            in {notification.roomName}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex justify-end space-x-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleView();
          }}
          className="flex items-center space-x-1 px-3 py-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-xs font-medium transition-colors"
        >
          <EyeIcon className="w-3 h-3" />
          <span>View</span>
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleRemove();
          }}
          className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-medium transition-colors"
        >
          Dismiss
        </button>
      </div>

      {/* Progress bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20 rounded-b-xl overflow-hidden">
        <div 
          className="h-full bg-white/40 transition-all duration-1000 ease-linear"
          style={{ 
            width: isHovered ? '100%' : '0%',
            transitionDuration: isHovered ? '0s' : '5s'
          }}
        />
      </div>
    </div>
  );
};

export default NotificationToast;
