import { pgTable, uuid, varchar, text, boolean, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

// Agent Types Table - CRUD for extensible agent type definitions
export const agentTypes = pgTable('agent_types', {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 50 }).notNull().unique(), // 'INTAKE', 'HELP_DESK', 'TRAINING', etc.
    name: varchar('name', { length: 100 }).notNull(),
    description: text('description'),
    isActive: boolean('is_active').default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
    codeIdx: uniqueIndex('idx_agent_types_code').on(table.code),
}));
