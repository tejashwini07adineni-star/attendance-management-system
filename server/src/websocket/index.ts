import { WebSocketServer, WebSocket } from 'ws';
import http from 'http';
import jwt from 'jsonwebtoken';
import { config } from '../config';

interface WSClient {
  ws: WebSocket;
  userId: string;
  role: string;
  sessionId?: string; // attendance session the client is watching
}

const clients: Map<string, WSClient> = new Map();

export function setupWebSocket(server: http.Server): void {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket, req) => {
    const url = new URL(req.url || '', `http://${req.headers.host}`);
    const token = url.searchParams.get('token');

    if (!token) {
      ws.close(4001, 'Authentication required');
      return;
    }

    try {
      const decoded = jwt.verify(token, config.jwt.secret) as {
        id: string;
        role: string;
      };

      const clientId = `${decoded.id}-${Date.now()}`;
      const client: WSClient = {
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
        } catch {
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
    } catch {
      ws.close(4001, 'Invalid token');
    }
  });
}

/**
 * Broadcast an event to all clients watching a specific attendance session.
 */
export function broadcastToSession(sessionId: string, event: any): void {
  const message = JSON.stringify(event);
  clients.forEach((client) => {
    if (
      client.sessionId === sessionId &&
      client.ws.readyState === WebSocket.OPEN
    ) {
      client.ws.send(message);
    }
  });
}

/**
 * Broadcast to a specific user.
 */
export function broadcastToUser(userId: string, event: any): void {
  const message = JSON.stringify(event);
  clients.forEach((client) => {
    if (client.userId === userId && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(message);
    }
  });
}
