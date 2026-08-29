import http from 'http';
export declare function setupWebSocket(server: http.Server): void;
/**
 * Broadcast an event to all clients watching a specific attendance session.
 */
export declare function broadcastToSession(sessionId: string, event: any): void;
/**
 * Broadcast to a specific user.
 */
export declare function broadcastToUser(userId: string, event: any): void;
//# sourceMappingURL=index.d.ts.map