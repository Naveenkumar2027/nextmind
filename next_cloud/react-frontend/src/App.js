import React from 'react';
import { NotificationProvider } from './contexts/NotificationContext';
import NotificationContainer from './components/NotificationContainer';
import './App.css';

function App() {
  return (
    <NotificationProvider websocketUrl="ws://localhost:3001">
      <div className="App">
        <NotificationContainer />
        
        {/* Demo content */}
        <div className="min-h-screen bg-gray-100 flex items-center justify-center">
          <div className="max-w-md mx-auto bg-white rounded-xl shadow-lg p-8">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">
              SmartTalk Notifications
            </h1>
            <p className="text-gray-600 mb-6">
              This is a demo of the SmartTalk notification system. 
              Notifications will appear in the top-right corner when new messages arrive.
            </p>
            <div className="space-y-4">
              <div className="p-4 bg-blue-50 rounded-lg">
                <h3 className="font-semibold text-blue-900 mb-2">Features:</h3>
                <ul className="text-sm text-blue-800 space-y-1">
                  <li>• Real-time WebSocket notifications</li>
                  <li>• Cross-tab synchronization</li>
                  <li>• Auto-dismiss with hover pause</li>
                  <li>• Click to open Talk conversation</li>
                  <li>• Production-ready performance</li>
                </ul>
              </div>
              <div className="p-4 bg-green-50 rounded-lg">
                <h3 className="font-semibold text-green-900 mb-2">Status:</h3>
                <p className="text-sm text-green-800">
                  WebSocket connection will be established automatically when integrated with Nextcloud.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NotificationProvider>
  );
}

export default App;
