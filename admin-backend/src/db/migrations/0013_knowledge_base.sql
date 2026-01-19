DO $$ BEGIN
 CREATE TYPE "document_source_type" AS ENUM('file_upload', 'url_import');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "document_status" AS ENUM('pending', 'processing', 'completed', 'failed');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "knowledge_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"document_group_id" uuid NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"is_latest" boolean DEFAULT true NOT NULL,
	"title" varchar(500) NOT NULL,
	"name" varchar(500) NOT NULL,
	"original_filename" varchar(500),
	"source_type" "document_source_type" NOT NULL,
	"source_url" text,
	"file_type" varchar(50) NOT NULL,
	"file_size_bytes" bigint,
	"file_path" text,
	"status" "document_status" DEFAULT 'pending',
	"chunk_count" integer DEFAULT 0,
	"error_message" text,
	"chunk_size" integer DEFAULT 1000,
	"chunk_overlap" integer DEFAULT 200,
	"description" text,
	"tags" jsonb DEFAULT '[]'::jsonb,
	"custom_metadata" jsonb DEFAULT '{}'::jsonb,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	"processed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "knowledge_vectors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"chunk_index" integer NOT NULL,
	"chunk_text" text NOT NULL,
	"embedding_vector" vector(1536),
	"embedding_model" varchar(100) DEFAULT 'text-embedding-3-small',
	"page_number" integer,
	"section_title" varchar(500),
	"token_count" integer,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_knowledge_docs_org_id" ON "knowledge_documents" ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_knowledge_docs_group_id" ON "knowledge_documents" ("document_group_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_knowledge_docs_status" ON "knowledge_documents" ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_knowledge_docs_file_type" ON "knowledge_documents" ("file_type");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_knowledge_docs_latest" ON "knowledge_documents" ("organization_id","is_latest");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idx_knowledge_docs_unique_version" ON "knowledge_documents" ("document_group_id","version");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_knowledge_vectors_doc_id" ON "knowledge_vectors" ("document_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_knowledge_vectors_org_id" ON "knowledge_vectors" ("organization_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_knowledge_vectors_chunk" ON "knowledge_vectors" ("document_id","chunk_index");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_created_by_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "admin_users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "knowledge_vectors" ADD CONSTRAINT "knowledge_vectors_document_id_knowledge_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "knowledge_documents"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "knowledge_vectors" ADD CONSTRAINT "knowledge_vectors_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
-- HNSW index for fast vector similarity search (cosine distance)
CREATE INDEX IF NOT EXISTS "idx_knowledge_vectors_embedding_hnsw" ON "knowledge_vectors"
    USING hnsw (embedding_vector vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);
