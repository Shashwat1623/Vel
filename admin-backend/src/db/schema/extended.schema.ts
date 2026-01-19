import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  integer,
  jsonb,
  inet,
  index,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { agents, adminUsers, organizations, auditActionEnum } from './core.schema';

// Audit Logs Table - KEEPING
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  agentId: uuid('agent_id').references(() => agents.id, { onDelete: 'set null' }),
  userId: uuid('user_id').references(() => adminUsers.id, { onDelete: 'set null' }),
  organizationId: uuid('organization_id').references(() => organizations.id, { onDelete: 'set null' }),
  sessionId: varchar('session_id', { length: 255 }),
  action: auditActionEnum('action').notNull(),
  resourceType: varchar('resource_type', { length: 100 }),
  resourceId: uuid('resource_id'),
  details: jsonb('details').default({}),
  ipAddress: inet('ip_address'),
  userAgent: text('user_agent'),
  durationMs: integer('duration_ms'),
  isSuccess: boolean('is_success').default(true),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  agentIdIdx: index('idx_audit_logs_agent_id').on(table.agentId),
  userIdIdx: index('idx_audit_logs_user_id').on(table.userId),
  organizationIdIdx: index('idx_audit_logs_organization_id').on(table.organizationId),
  actionIdx: index('idx_audit_logs_action').on(table.action),
  createdAtIdx: index('idx_audit_logs_created_at').on(table.createdAt),
  resourceIdx: index('idx_audit_logs_resource').on(table.resourceType, table.resourceId),
}));

// Refresh Tokens Table - KEEPING
export const refreshTokens = pgTable('refresh_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => adminUsers.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 255 }).notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  isRevoked: boolean('is_revoked').default(false),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  userIdIdx: index('idx_refresh_tokens_user_id').on(table.userId),
  tokenHashIdx: index('idx_refresh_tokens_hash').on(table.tokenHash),
  expiresIdx: index('idx_refresh_tokens_expires').on(table.expiresAt),
}));

// Relations
export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  agent: one(agents, {
    fields: [auditLogs.agentId],
    references: [agents.id],
  }),
  user: one(adminUsers, {
    fields: [auditLogs.userId],
    references: [adminUsers.id],
  }),
}));
