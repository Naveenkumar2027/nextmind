/**
 * SmartTalk WebSocket Middleware
 * Handles real-time notifications between Nextcloud Talk and frontend clients
 */

const WebSocket = require('ws');
const Redis = require('redis');
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const axios = require('axios');

class SmartTalkWebSocketServer {
    constructor() {
        this.config = {
            port: process.env.PORT || 3001,
            redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
            nextcloudUrl: process.env.NEXTCLOUD_URL || 'http://localhost:8080',
            nextcloudUser: process.env.NEXTCLOUD_USER || 'admin',
            nextcloudPassword: process.env.NEXTCLOUD_PASSWORD || 'admin123',
            maxConnections: 1000,
            heartbeatInterval: 30000,
            reconnectDelay: 5000,
            skipRedis: true // Skip Redis for now to test without it
        };

        this.clients = new Map();
        this.redis = null;
        this.wss = null;
        this.expressApp = null;
        this.server = null;
        this.isConnected = false;
        this.messageCache = new Map();
        this.lastMessageIds = new Map();

        this.init();
    }

    async init() {
        try {
            await this.connectRedis();
            this.setupExpress();
            this.setupWebSocket();
            this.setupPolling();
            this.setupHeartbeat();
            console.log(`[SmartTalk] WebSocket server started on port ${this.config.port}`);
        } catch (error) {
            console.error('[SmartTalk] Initialization failed:', error);
            process.exit(1);
        }
    }

    async connectRedis() {
        if (this.config.skipRedis) {
            console.log('[SmartTalk] Skipping Redis connection for testing');
            this.isConnected = true;
            return Promise.resolve();
        }
        
        return new Promise((resolve, reject) => {
            this.redis = Redis.createClient({
                url: this.config.redisUrl,
                retry_strategy: (options) => {
                    if (options.error && options.error.code === 'ECONNREFUSED') {
                        console.error('[SmartTalk] Redis connection refused');
                        return new Error('Redis connection refused');
                    }
                    if (options.total_retry_time > 1000 * 60 * 60) {
                        console.error('[SmartTalk] Redis retry time exhausted');
                        return new Error('Retry time exhausted');
                    }
                    if (options.attempt > 10) {
                        console.error('[SmartTalk] Redis max retry attempts reached');
                        return undefined;
                    }
                    return Math.min(options.attempt * 100, 3000);
                }
            });

            this.redis.on('connect', () => {
                console.log('[SmartTalk] Connected to Redis');
                this.isConnected = true;
                resolve();
            });

            this.redis.on('error', (error) => {
                console.error('[SmartTalk] Redis error:', error);
                this.isConnected = false;
                reject(error);
            });

            this.redis.on('reconnecting', () => {
                console.log('[SmartTalk] Reconnecting to Redis...');
            });

            this.redis.connect();
        });
    }

    setupExpress() {
        this.expressApp = express();
        this.expressApp.use(cors());
        this.expressApp.use(express.json());

        // Health check endpoint
        this.expressApp.get('/health', (req, res) => {
            res.json({
                status: 'ok',
                connections: this.clients.size,
                redis: this.isConnected,
                uptime: process.uptime()
            });
        });

        // Metrics endpoint
        this.expressApp.get('/metrics', (req, res) => {
            res.json({
                activeConnections: this.clients.size,
                redisConnected: this.isConnected,
                messageCacheSize: this.messageCache.size,
                uptime: process.uptime(),
                memoryUsage: process.memoryUsage()
            });
        });
    }

    setupWebSocket() {
        this.server = this.expressApp.listen(this.config.port, () => {
            console.log(`[SmartTalk] HTTP server listening on port ${this.config.port}`);
        });

        this.wss = new WebSocket.Server({
            server: this.server,
            maxPayload: 1024 * 1024, // 1MB
            perMessageDeflate: {
                zlibDeflateOptions: {
                    level: 3,
                    memLevel: 7,
                    threshold: 1024
                }
            }
        });

        this.wss.on('connection', (ws, req) => {
            this.handleConnection(ws, req);
        });

        this.wss.on('error', (error) => {
            console.error('[SmartTalk] WebSocket server error:', error);
        });
    }

    handleConnection(ws, req) {
        const clientId = this.generateClientId();
        const clientInfo = {
            id: clientId,
            ws: ws,
            authenticated: false,
            userId: null,
            lastPing: Date.now(),
            ip: req.socket.remoteAddress,
            userAgent: req.headers['user-agent']
        };

        this.clients.set(clientId, clientInfo);

        console.log(`[SmartTalk] Client connected: ${clientId} (${this.clients.size}/${this.config.maxConnections})`);

        ws.on('message', (data) => {
            this.handleMessage(clientId, data);
        });

        ws.on('close', () => {
            this.handleDisconnection(clientId);
        });

        ws.on('error', (error) => {
            console.error(`[SmartTalk] Client ${clientId} error:`, error);
            this.handleDisconnection(clientId);
        });

        ws.on('pong', () => {
            const client = this.clients.get(clientId);
            if (client) {
                client.lastPing = Date.now();
            }
        });

        // Send welcome message
        this.sendToClient(clientId, {
            type: 'welcome',
            clientId: clientId,
            serverTime: Date.now()
        });
    }

    handleMessage(clientId, data) {
        try {
            const message = JSON.parse(data);
            const client = this.clients.get(clientId);

            if (!client) return;

            switch (message.type) {
                case 'auth':
                    this.handleAuth(clientId, message);
                    break;
                case 'ping':
                    this.sendToClient(clientId, { type: 'pong', timestamp: Date.now() });
                    break;
                case 'subscribe':
                    this.handleSubscribe(clientId, message);
                    break;
                case 'unsubscribe':
                    this.handleUnsubscribe(clientId, message);
                    break;
                default:
                    console.warn(`[SmartTalk] Unknown message type from ${clientId}:`, message.type);
            }
        } catch (error) {
            console.error(`[SmartTalk] Invalid message from ${clientId}:`, error);
        }
    }

    handleAuth(clientId, message) {
        const client = this.clients.get(clientId);
        if (!client) return;

        // In production, validate the token with Nextcloud
        // For now, accept any non-empty token
        if (message.token && message.userId) {
            client.authenticated = true;
            client.userId = message.userId;
            client.token = message.token;

            this.sendToClient(clientId, {
                type: 'auth_success',
                userId: message.userId
            });

            console.log(`[SmartTalk] Client ${clientId} authenticated as ${message.userId}`);
        } else {
            this.sendToClient(clientId, {
                type: 'auth_error',
                message: 'Invalid authentication'
            });
        }
    }

    handleSubscribe(clientId, message) {
        const client = this.clients.get(clientId);
        if (!client || !client.authenticated) return;

        // Subscribe to specific room or all rooms
        if (!client.subscriptions) {
            client.subscriptions = new Set();
        }

        if (message.roomToken) {
            client.subscriptions.add(message.roomToken);
        } else {
            client.subscriptions.add('*'); // All rooms
        }

        this.sendToClient(clientId, {
            type: 'subscribed',
            roomToken: message.roomToken || '*'
        });
    }

    handleUnsubscribe(clientId, message) {
        const client = this.clients.get(clientId);
        if (!client || !client.subscriptions) return;

        if (message.roomToken) {
            client.subscriptions.delete(message.roomToken);
        } else {
            client.subscriptions.clear();
        }

        this.sendToClient(clientId, {
            type: 'unsubscribed',
            roomToken: message.roomToken || '*'
        });
    }

    handleDisconnection(clientId) {
        this.clients.delete(clientId);
        console.log(`[SmartTalk] Client disconnected: ${clientId} (${this.clients.size} remaining)`);
    }

    sendToClient(clientId, message) {
        const client = this.clients.get(clientId);
        if (!client || client.ws.readyState !== WebSocket.OPEN) return;

        try {
            client.ws.send(JSON.stringify(message));
        } catch (error) {
            console.error(`[SmartTalk] Failed to send message to ${clientId}:`, error);
            this.handleDisconnection(clientId);
        }
    }

    broadcastToClients(message, roomToken = null) {
        const clientsToNotify = Array.from(this.clients.values()).filter(client => {
            if (!client.authenticated) return false;
            if (!client.subscriptions) return false;
            return client.subscriptions.has('*') || (roomToken && client.subscriptions.has(roomToken));
        });

        clientsToNotify.forEach(client => {
            this.sendToClient(client.id, message);
        });

        console.log(`[SmartTalk] Broadcasted message to ${clientsToNotify.length} clients`);
    }

    setupPolling() {
        // Poll Nextcloud Talk for new messages every 2 seconds
        cron.schedule('*/2 * * * * *', async () => {
            if (!this.isConnected) return;

            try {
                await this.pollForNewMessages();
            } catch (error) {
                console.error('[SmartTalk] Polling error:', error);
            }
        });
    }

    async pollForNewMessages() {
        try {
            // Get all Talk rooms
            const roomsResponse = await axios.get(`${this.config.nextcloudUrl}/ocs/v2.php/apps/spreed/api/v4/room`, {
                headers: {
                    'OCS-APIRequest': 'true',
                    'Accept': 'application/json',
                    'Authorization': `Basic ${Buffer.from(`${this.config.nextcloudUser}:${this.config.nextcloudPassword}`).toString('base64')}`
                }
            });

            const rooms = roomsResponse.data?.ocs?.data || [];

            for (const room of rooms) {
                await this.checkRoomForNewMessages(room);
            }
        } catch (error) {
            console.error('[SmartTalk] Failed to poll rooms:', error.message);
        }
    }

    async checkRoomForNewMessages(room) {
        try {
            const messagesResponse = await axios.get(
                `${this.config.nextcloudUrl}/ocs/v2.php/apps/spreed/api/v4/room/${room.token}/message`,
                {
                    headers: {
                        'OCS-APIRequest': 'true',
                        'Accept': 'application/json',
                        'Authorization': `Basic ${Buffer.from(`${this.config.nextcloudUser}:${this.config.nextcloudPassword}`).toString('base64')}`
                    }
                }
            );

            const messages = messagesResponse.data?.ocs?.data?.messages || [];
            if (messages.length === 0) return;

            const lastMessage = messages[messages.length - 1];
            const lastSeenKey = `last_message_${room.token}`;
            const lastSeenId = this.lastMessageIds.get(lastSeenKey);

            if (!lastSeenId || lastMessage.id !== lastSeenId) {
                this.lastMessageIds.set(lastSeenKey, lastMessage.id);

                const notification = {
                    type: 'new_message',
                    message: {
                        id: lastMessage.id,
                        sender: lastMessage.actorDisplayName || 'Unknown',
                        content: lastMessage.message || '',
                        timestamp: lastMessage.timestamp * 1000,
                        roomToken: room.token,
                        roomName: room.displayName || 'Talk'
                    }
                };

                this.broadcastToClients(notification, room.token);

                // Store in Redis for persistence
                if (this.isConnected) {
                    await this.redis.setEx(
                        `notification:${lastMessage.id}`,
                        3600, // 1 hour TTL
                        JSON.stringify(notification.message)
                    );
                }
            }
        } catch (error) {
            console.error(`[SmartTalk] Failed to check room ${room.token}:`, error.message);
        }
    }

    setupHeartbeat() {
        setInterval(() => {
            const now = Date.now();
            const deadClients = [];

            this.clients.forEach((client, clientId) => {
                if (now - client.lastPing > this.config.heartbeatInterval * 2) {
                    deadClients.push(clientId);
                } else {
                    // Send ping
                    if (client.ws.readyState === WebSocket.OPEN) {
                        client.ws.ping();
                    }
                }
            });

            // Remove dead clients
            deadClients.forEach(clientId => {
                this.handleDisconnection(clientId);
            });
        }, this.config.heartbeatInterval);
    }

    generateClientId() {
        return 'client_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    async shutdown() {
        console.log('[SmartTalk] Shutting down WebSocket server...');

        // Close all client connections
        this.clients.forEach((client, clientId) => {
            this.sendToClient(clientId, {
                type: 'server_shutdown',
                message: 'Server is shutting down'
            });
            client.ws.close();
        });

        // Close WebSocket server
        if (this.wss) {
            this.wss.close();
        }

        // Close HTTP server
        if (this.server) {
            this.server.close();
        }

        // Close Redis connection
        if (this.redis) {
            await this.redis.quit();
        }

        console.log('[SmartTalk] Shutdown complete');
    }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
    console.log('\n[SmartTalk] Received SIGINT, shutting down gracefully...');
    await server.shutdown();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\n[SmartTalk] Received SIGTERM, shutting down gracefully...');
    await server.shutdown();
    process.exit(0);
});

// Start the server
const server = new SmartTalkWebSocketServer();

module.exports = SmartTalkWebSocketServer;
