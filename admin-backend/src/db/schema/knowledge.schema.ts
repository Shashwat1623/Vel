import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  integer,
  bigint,
  jsonb,
  pgEnum,
  index,
  uniqueIndex,
  customType,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { organizations, adminUsers } from './core.schema';

// Custom vector type for pgvector (1536 dimensions for OpenAI embeddings)
const vector = customType<{ data: number[]; driverData: string }>({
  dataType() {
    return 'vector(1536)';
  },
  toDriver(value: number[]): string {
    return `[${value.join(',')}]`;
  },
  fromDriver(value: string): number[] {
    return value.slice(1, -1).split(',').map(Number);
  },
});

// Enums
export const documentStatusEnum = pgEnum('document_status', [
  'pending',
  'processing',
  'completed',
  'failed',
]);

export const documentSourceTypeEnum = pgEnum('document_source_type', [
  'file_upload',
  'url_import',
]);

// Knowledge Documents Table
export const knowledgeDocuments = pgTable('knowledge_documents', {
  id: uuid('id').defaultRandom().primaryKey(),
  organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),

  // Document Identity (Versioning)
  documentGroupId: uuid('document_group_id').notNull(),
  version: integer('version').notNull().default(1),
  isLatest: boolean('is_latest').notNull().default(true),

  // Document Info
  title: varchar('title', { length: 500 }).notNull(), // User-provided title for identification
  name: varchar('name', { length: 500 }).notNull(), // Display name (can be same as title or filename)
  originalFilename: varchar('original_filename', { length: 500 }), // NULL for URL imports
  sourceType: documentSourceTypeEnum('source_type').notNull(),
  sourceUrl: text('source_url'), // For URL imports
  fileType: varchar('file_type', { length: 50 }).notNull(), // 'pdf', 'docx', 'txt', 'md', 'html'
  fileSizeBytes: bigint('file_size_bytes', { mode: 'number' }),
  filePath: text('file_path'), // Local storage path

  // Processing
  status: documentStatusEnum('status').default('pending'),
  chunkCount: integer('chunk_count').default(0),
  errorMessage: text('error_message'),

  // Chunking Config (stored for reference)
  chunkSize: integer('chunk_size').default(1000),
  chunkOverlap: integer('chunk_overlap').default(200),

  // Metadata
  description: text('description'),
  tags: jsonb('tags').default([]),
  customMetadata: jsonb('custom_metadata').default({}),

  // Audit
  createdBy: uuid('created_by').references(() => adminUsers.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  processedAt: timestamp('processed_at', { withTimezone: true }),
}, (table) => ({
  orgIdIdx: index('idx_knowledge_docs_org_id').on(table.organizationId),
  groupIdIdx: index('idx_knowledge_docs_group_id').on(table.documentGroupId),
  statusIdx: index('idx_knowledge_docs_status').on(table.status),
  fileTypeIdx: index('idx_knowledge_docs_file_type').on(table.fileType),
  latestIdx: index('idx_knowledge_docs_latest').on(table.organizationId, table.isLatest),
  uniqueVersion: uniqueIndex('idx_knowledge_docs_unique_version').on(table.documentGroupId, table.version),
}));

// Knowledge Vectors Table
export const knowledgeVectors = pgTable('knowledge_vectors', {
  id: uuid('id').defaultRandom().primaryKey(),
  documentId: uuid('document_id').notNull().references(() => knowledgeDocuments.id, { onDelete: 'cascade' }),
  organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),

  // Chunk Info
  chunkIndex: integer('chunk_index').notNull(),
  chunkText: text('chunk_text').notNull(),

  // Embedding
  embeddingVector: vector('embedding_vector'),
  embeddingModel: varchar('embedding_model', { length: 100 }).default('text-embedding-3-small'),

  // Context (for display)
  pageNumber: integer('page_number'),
  sectionTitle: varchar('section_title', { length: 500 }),

  // Metadata
  tokenCount: integer('token_count'),
  metadata: jsonb('metadata').default({}),

  // Timestamps
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
  docIdIdx: index('idx_knowledge_vectors_doc_id').on(table.documentId),
  orgIdIdx: index('idx_knowledge_vectors_org_id').on(table.organizationId),
  chunkIdx: index('idx_knowledge_vectors_chunk').on(table.documentId, table.chunkIndex),
}));

// Relations
export const knowledgeDocumentsRelations = relations(knowledgeDocuments, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [knowledgeDocuments.organizationId],
    references: [organizations.id],
  }),
  createdByUser: one(adminUsers, {
    fields: [knowledgeDocuments.createdBy],
    references: [adminUsers.id],
  }),
  vectors: many(knowledgeVectors),
}));

export const knowledgeVectorsRelations = relations(knowledgeVectors, ({ one }) => ({
  document: one(knowledgeDocuments, {
    fields: [knowledgeVectors.documentId],
    references: [knowledgeDocuments.id],
  }),
  organization: one(organizations, {
    fields: [knowledgeVectors.organizationId],
    references: [organizations.id],
  }),
}));
