DO $$ BEGIN
 CREATE TYPE "agent_type" AS ENUM('INTAKE', 'HELP_DESK', 'TRAINING');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agent_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "agent_types_code_unique" UNIQUE("code")
);
--> statement-breakpoint
DROP TABLE IF EXISTS "agent_additional_metadata";--> statement-breakpoint
DROP TABLE IF EXISTS "agent_schema_embeddings";--> statement-breakpoint
DROP TABLE IF EXISTS "chat_sessions";--> statement-breakpoint
DROP TABLE IF EXISTS "forbidden_fields";--> statement-breakpoint
DROP TABLE IF EXISTS "query_history";--> statement-breakpoint
DROP TABLE IF EXISTS "query_llm_calls";--> statement-breakpoint
DROP TABLE IF EXISTS "query_pipeline_execution";--> statement-breakpoint
DROP TABLE IF EXISTS "sensitive_field_registry_agent";--> statement-breakpoint
DROP TABLE IF EXISTS "sensitive_field_registry_global";--> statement-breakpoint
DROP TABLE IF EXISTS "agent_connectors";--> statement-breakpoint
DROP TABLE IF EXISTS "agent_export_jobs";--> statement-breakpoint
DROP TABLE IF EXISTS "agent_workflows";--> statement-breakpoint
DROP TABLE IF EXISTS "system_node_types";--> statement-breakpoint
DROP TABLE IF EXISTS "workflow_edges";--> statement-breakpoint
DROP TABLE IF EXISTS "workflow_executions";--> statement-breakpoint
DROP TABLE IF EXISTS "workflow_node_executions";--> statement-breakpoint
DROP TABLE IF EXISTS "workflow_nodes";--> statement-breakpoint
ALTER TABLE "admin_users" DROP CONSTRAINT "admin_users_organization_id_organizations_id_fk";
--> statement-breakpoint
ALTER TABLE "user_agent_access" DROP CONSTRAINT "user_agent_access_granted_by_admin_users_id_fk";
--> statement-breakpoint
DROP INDEX IF EXISTS "idx_admin_users_role";--> statement-breakpoint
DROP INDEX IF EXISTS "idx_agent_columns_sensitive";--> statement-breakpoint
DROP INDEX IF EXISTS "idx_agents_workflow_type";--> statement-breakpoint
DROP INDEX IF EXISTS "idx_magic_links_token";--> statement-breakpoint
ALTER TABLE "agent_external_db_credentials" ALTER COLUMN "schema_filter_include" SET DEFAULT '{}'::text[];--> statement-breakpoint
ALTER TABLE "agent_external_db_credentials" ALTER COLUMN "schema_filter_exclude" SET DEFAULT '{}'::text[];--> statement-breakpoint
ALTER TABLE "agents" ALTER COLUMN "tags" SET DEFAULT '{}'::text[];--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='agents' AND column_name='type') THEN ALTER TABLE "agents" ADD COLUMN "type" "agent_type" DEFAULT 'INTAKE'; END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='agents' AND column_name='config') THEN ALTER TABLE "agents" ADD COLUMN "config" jsonb DEFAULT '{}'::jsonb; END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='agents' AND column_name='published') THEN ALTER TABLE "agents" ADD COLUMN "published" boolean DEFAULT false; END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='magic_links' AND column_name='used_at') THEN ALTER TABLE "magic_links" ADD COLUMN "used_at" timestamp with time zone; END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='organizations' AND column_name='billing_email') THEN ALTER TABLE "organizations" ADD COLUMN "billing_email" varchar(255); END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='organizations' AND column_name='billing_company') THEN ALTER TABLE "organizations" ADD COLUMN "billing_company" varchar(255); END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='organizations' AND column_name='subscription_tier') THEN ALTER TABLE "organizations" ADD COLUMN "subscription_tier" varchar(50) DEFAULT 'free'; END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='organizations' AND column_name='allowed_agent_types') THEN ALTER TABLE "organizations" ADD COLUMN "allowed_agent_types" text[] DEFAULT '{}'::text[]; END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='organizations' AND column_name='status') THEN ALTER TABLE "organizations" ADD COLUMN "status" varchar(20) DEFAULT 'active'; END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='organizations' AND column_name='suspended_at') THEN ALTER TABLE "organizations" ADD COLUMN "suspended_at" timestamp with time zone; END IF; END $$;--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='organizations' AND column_name='suspended_reason') THEN ALTER TABLE "organizations" ADD COLUMN "suspended_reason" text; END IF; END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idx_agent_types_code" ON "agent_types" ("code");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_agents_type" ON "agents" ("type");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idx_magic_links_token" ON "magic_links" ("token");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "admin_users" ADD CONSTRAINT "admin_users_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_agent_access" ADD CONSTRAINT "user_agent_access_granted_by_admin_users_id_fk" FOREIGN KEY ("granted_by") REFERENCES "admin_users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "admin_users" DROP COLUMN IF EXISTS "refresh_token_hash";--> statement-breakpoint
ALTER TABLE "admin_users" DROP COLUMN IF EXISTS "password_changed_at";--> statement-breakpoint
ALTER TABLE "agent_columns" DROP COLUMN IF EXISTS "is_sensitive";--> statement-breakpoint
ALTER TABLE "agent_columns" DROP COLUMN IF EXISTS "sensitivity_override";--> statement-breakpoint
ALTER TABLE "agent_columns" DROP COLUMN IF EXISTS "masking_strategy_override";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN IF EXISTS "custom_dictionary";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN IF EXISTS "system_prompt_override";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN IF EXISTS "max_results_limit";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN IF EXISTS "timeout_seconds";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN IF EXISTS "disabled_sensitivity_rules";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN IF EXISTS "is_static";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN IF EXISTS "workflow_type";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN IF EXISTS "active_workflow_id";--> statement-breakpoint
ALTER TABLE "user_agent_access" DROP COLUMN IF EXISTS "updated_at";--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'magic_links_token_unique') THEN ALTER TABLE "magic_links" ADD CONSTRAINT "magic_links_token_unique" UNIQUE("token"); END IF; END $$;