import { User } from './User';
export declare class AuditLog {
    id: string;
    user_id: string;
    user: User;
    action: string;
    entity_type: string;
    entity_id: string;
    ip_address: string;
    user_agent: string;
    details: Record<string, any>;
    created_at: Date;
}
//# sourceMappingURL=AuditLog.d.ts.map