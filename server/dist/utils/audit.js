"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAuditLog = createAuditLog;
const database_1 = require("../config/database");
const AuditLog_1 = require("../models/AuditLog");
async function createAuditLog(params) {
    try {
        const repo = database_1.AppDataSource.getRepository(AuditLog_1.AuditLog);
        const log = repo.create({
            user_id: params.userId || undefined,
            action: params.action,
            entity_type: params.entityType,
            entity_id: params.entityId || undefined,
            ip_address: params.ipAddress || null,
            user_agent: params.userAgent || null,
            details: params.details || null,
        });
        await repo.save(log);
    }
    catch (error) {
        // Audit logging should never crash the main operation
        console.error('Audit log creation failed:', error);
    }
}
//# sourceMappingURL=audit.js.map