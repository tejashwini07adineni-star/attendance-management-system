"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupWebSocket = setupWebSocket;
exports.broadcastToSession = broadcastToSession;
exports.broadcastToUser = broadcastToUser;
const ws_1 = require("ws");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const config_1 = require("../config");
const clients = new Map();
function setupWebSocket(server) {
    const wss = new ws_1.WebSocketServer({ server, path: '/ws' });
    wss.on('connection', (ws, req) => {
        const url = new URL(req.url || '', `http://${req.headers.host}`);
        const token = url.searchParams.get('token');
        if (!token) {
            ws.close(4001, 'Authentication required');
            return;
        }
        try {
            const decoded = jsonwebtoken_1.default.verify(token, config_1.config.jwt.secret);
            const clientId = `${decoded.id}-${Date.now()}`;
            const client = {
                ws,
                userId: decoded.id,
                role: decoded.role,
            };
            clients.set(clientId, client);
            ws.on('message', (data) => {
                try {
                    const message = JSON.parse(data.toString());
                    // Allow clients to subscribe to a session
                    if (message.type === 'subscribe_session') {
                        client.sessionId = message.sessionId;
                    }
                    // Allow clients to unsubscribe
                    if (message.type === 'unsubscribe_session') {
                        client.sessionId = undefined;
                    }
                }
                catch {
                    // Ignore malformed messages
                }
            });
            ws.on('close', () => {
                clients.delete(clientId);
            });
            ws.on('error', () => {
                clients.delete(clientId);
            });
            // Send connection confirmation
            ws.send(JSON.stringify({ type: 'connected', userId: decoded.id }));
        }
        catch {
            ws.close(4001, 'Invalid token');
        }
    });
}
/**
 * Broadcast an event to all clients watching a specific attendance session.
 */
function broadcastToSession(sessionId, event) {
    const message = JSON.stringify(event);
    clients.forEach((client) => {
        if (client.sessionId === sessionId &&
            client.ws.readyState === ws_1.WebSocket.OPEN) {
            client.ws.send(message);
        }
    });
}
/**
 * Broadcast to a specific user.
 */
function broadcastToUser(userId, event) {
    const message = JSON.stringify(event);
    clients.forEach((client) => {
        if (client.userId === userId && client.ws.readyState === ws_1.WebSocket.OPEN) {
            client.ws.send(message);
        }
    });
}
//# sourceMappingURL=index.js.map