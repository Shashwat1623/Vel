DO $$ BEGIN
 CREATE TYPE "export_job_status" AS ENUM('pending', 'processing', 'completed', 'failed', 'expired');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agent_export_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"workflow_id" uuid NOT NULL,
	"status" "export_job_status" DEFAULT 'pending' NOT NULL,
	"export_options" jsonb DEFAULT '{}'::jsonb,
	"agent_name" varchar(255) NOT NULL,
	"agent_slug" varchar(255) NOT NULL,
	"export_version" varchar(50) DEFAULT '1.0.0',
	"file_path" varchar(1024),
	"file_size" integer,
	"download_count" integer DEFAULT 0,
	"validation_result" jsonb,
	"progress" integer DEFAULT 0,
	"current_step" varchar(255),
	"exported_nodes" integer DEFAULT 0,
	"exported_prompts" integer DEFAULT 0,
	"unsupported_nodes" jsonb DEFAULT '[]'::jsonb,
	"warnings" jsonb DEFAULT '[]'::jsonb,
	"error_message" text,
	"error_stack" text,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "agent_workflows" ADD COLUMN "is_latest" boolean DEFAULT false;
EXCEPTION
 WHEN duplicate_column THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_export_jobs_agent_id" ON "agent_export_jobs" ("agent_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_export_jobs_workflow_id" ON "agent_export_jobs" ("workflow_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_export_jobs_status" ON "agent_export_jobs" ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_export_jobs_created_at" ON "agent_export_jobs" ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_export_jobs_expires_at" ON "agent_export_jobs" ("expires_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_agent_workflows_is_latest" ON "agent_workflows" ("is_latest");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "agent_export_jobs" ADD CONSTRAINT "agent_export_jobs_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "agent_export_jobs" ADD CONSTRAINT "agent_export_jobs_workflow_id_agent_workflows_id_fk" FOREIGN KEY ("workflow_id") REFERENCES "agent_workflows"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "agent_export_jobs" ADD CONSTRAINT "agent_export_jobs_created_by_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "admin_users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
