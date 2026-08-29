import { AppDataSource } from '../config/database';
import { AuditLog } from '../models/AuditLog';

export async function createAuditLog(params: {
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, any>;
}): Promise<void> {
  try {
    const repo = AppDataSource.getRepository(AuditLog);
    const log = repo.create({
      user_id: params.userId || undefined as any,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId || undefined as any,
      ip_address: params.ipAddress || null as any,
      user_agent: params.userAgent || null as any,
      details: params.details || null as any,
    });
    await repo.save(log);
  } catch (error) {
    // Audit logging should never crash the main operation
    console.error('Audit log creation failed:', error);
  }
}
