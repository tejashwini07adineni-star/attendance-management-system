export declare function createAuditLog(params: {
    userId?: string;
    action: string;
    entityType: string;
    entityId?: string;
    ipAddress?: string;
    userAgent?: string;
    details?: Record<string, any>;
}): Promise<void>;
//# sourceMappingURL=audit.d.ts.map