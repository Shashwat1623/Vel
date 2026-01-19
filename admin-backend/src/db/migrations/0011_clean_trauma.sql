DO $$ BEGIN
 CREATE TYPE "agent_workflow_type" AS ENUM('default', 'custom');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "connector_type" AS ENUM('database', 'rest_api', 'graphql', 'email', 'slack', 'whatsapp', 'sms', 'calendar', 'storage', 'custom');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "edge_type" AS ENUM('default', 'conditional', 'error');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "execution_status" AS ENUM('pending', 'running', 'paused', 'completed', 'failed', 'cancelled');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "node_category" AS ENUM('trigger', 'input', 'ai_llm', 'logic', 'data', 'integration', 'document', 'communication', 'human_handoff', 'training', 'analytics', 'security', 'utility');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "node_complexity" AS ENUM('low', 'medium', 'high');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "workflow_status" AS ENUM('draft', 'testing', 'published', 'archived');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "workflow_type" AS ENUM('default', 'custom');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agent_connectors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"connector_type" "connector_type" NOT NULL,
	"config" jsonb NOT NULL,
	"credentials_encrypted" text,
	"oauth_tokens_encrypted" text,
	"oauth_expires_at" timestamp with time zone,
	"last_health_check" timestamp with time zone,
	"is_healthy" boolean DEFAULT true,
	"health_message" text,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agent_workflows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" text,
	"workflow_type" "workflow_type" DEFAULT 'custom',
	"version" integer DEFAULT 1,
	"parent_version_id" uuid,
	"status" "workflow_status" DEFAULT 'draft',
	"entry_node_id" uuid,
	"graph_snapshot" jsonb,
	"settings" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	"published_at" timestamp with time zone,
	"created_by" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "system_node_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"node_type" varchar(100) NOT NULL,
	"display_name" varchar(255) NOT NULL,
	"description" text,
	"category" "node_category" NOT NULL,
	"complexity" "node_complexity" DEFAULT 'medium',
	"icon" varchar(50) DEFAULT 'default',
	"color" varchar(20) DEFAULT '#6366f1',
	"config_schema" jsonb,
	"input_schema" jsonb,
	"output_schema" jsonb,
	"input_ports" jsonb DEFAULT '[]'::jsonb,
	"output_ports" jsonb DEFAULT '[]'::jsonb,
	"required_state_fields" jsonb DEFAULT '[]'::jsonb,
	"output_state_fields" jsonb DEFAULT '[]'::jsonb,
	"supports_conditional_routing" boolean DEFAULT false,
	"routing_outputs" jsonb DEFAULT '[]'::jsonb,
	"is_entry_point" boolean DEFAULT false,
	"is_terminal" boolean DEFAULT false,
	"max_instances" integer,
	"requires_connector" "connector_type",
	"supports_streaming" boolean DEFAULT false,
	"default_timeout_ms" integer DEFAULT 30000,
	"is_system" boolean DEFAULT true,
	"is_active" boolean DEFAULT true,
	"is_mvp" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "system_node_types_node_type_unique" UNIQUE("node_type")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "workflow_edges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workflow_id" uuid NOT NULL,
	"source_node_id" uuid NOT NULL,
	"target_node_id" uuid NOT NULL,
	"source_port" varchar(100) DEFAULT 'default',
	"target_port" varchar(100) DEFAULT 'default',
	"edge_type" "edge_type" DEFAULT 'default',
	"condition" jsonb,
	"priority" integer DEFAULT 0,
	"label" varchar(100),
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "workflow_executions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workflow_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"session_id" uuid,
	"thread_id" varchar(255),
	"triggered_by" varchar(100),
	"status" "execution_status" DEFAULT 'pending',
	"started_at" timestamp with time zone DEFAULT now(),
	"completed_at" timestamp with time zone,
	"duration_ms" integer,
	"input_data" jsonb,
	"output_data" jsonb,
	"final_response" text,
	"execution_path" jsonb,
	"total_tokens" integer DEFAULT 0,
	"total_cost" real DEFAULT 0,
	"node_count" integer DEFAULT 0,
	"error_message" text,
	"error_node" varchar(100),
	"final_state" jsonb,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "workflow_node_executions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"execution_id" uuid NOT NULL,
	"node_key" varchar(100) NOT NULL,
	"node_type" varchar(100) NOT NULL,
	"execution_order" integer NOT NULL,
	"started_at" timestamp with time zone DEFAULT now(),
	"completed_at" timestamp with time zone,
	"duration_ms" integer,
	"input_state" jsonb,
	"output_state" jsonb,
	"status" varchar(50),
	"error_message" text,
	"tokens_input" integer,
	"tokens_output" integer,
	"llm_model" varchar(100),
	"routing_decision" varchar(100)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "workflow_nodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workflow_id" uuid NOT NULL,
	"node_key" varchar(100) NOT NULL,
	"node_type" varchar(100) NOT NULL,
	"display_name" varchar(255),
	"description" text,
	"position_x" real DEFAULT 0,
	"position_y" real DEFAULT 0,
	"config" jsonb DEFAULT '{}'::jsonb,
	"input_template" jsonb DEFAULT '{}'::jsonb,
	"output_template" jsonb DEFAULT '{}'::jsonb,
	"prompt_override" text,
	"prompt_variables" jsonb DEFAULT '{}'::jsonb,
	"connector_id" uuid,
	"timeout_ms" integer DEFAULT 30000,
	"retry_count" integer DEFAULT 0,
	"retry_delay_ms" integer DEFAULT 1000,
	"is_enabled" boolean DEFAULT true,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "workflow_type" "agent_workflow_type" DEFAULT 'default';--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "active_workflow_id" uuid;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_agent_connectors_agent_id" ON "agent_connectors" ("agent_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_agent_connectors_type" ON "agent_connectors" ("connector_type");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "unique_connector_agent_name" ON "agent_connectors" ("agent_id","name");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_agent_workflows_agent_id" ON "agent_workflows" ("agent_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_agent_workflows_status" ON "agent_workflows" ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_agent_workflows_type" ON "agent_workflows" ("workflow_type");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "unique_workflow_agent_name_version" ON "agent_workflows" ("agent_id","name","version");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idx_system_node_types_type" ON "system_node_types" ("node_type");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_system_node_types_category" ON "system_node_types" ("category");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_system_node_types_active" ON "system_node_types" ("is_active");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_system_node_types_mvp" ON "system_node_types" ("is_mvp");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_edges_workflow_id" ON "workflow_edges" ("workflow_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_edges_source" ON "workflow_edges" ("source_node_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_edges_target" ON "workflow_edges" ("target_node_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_executions_workflow_id" ON "workflow_executions" ("workflow_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_executions_agent_id" ON "workflow_executions" ("agent_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_executions_session_id" ON "workflow_executions" ("session_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_executions_status" ON "workflow_executions" ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_executions_started_at" ON "workflow_executions" ("started_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_node_executions_execution_id" ON "workflow_node_executions" ("execution_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_node_executions_node_key" ON "workflow_node_executions" ("node_key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_nodes_workflow_id" ON "workflow_nodes" ("workflow_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_workflow_nodes_type" ON "workflow_nodes" ("node_type");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "unique_workflow_node_key" ON "workflow_nodes" ("workflow_id","node_key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_agents_workflow_type" ON "agents" ("workflow_type");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "agent_connectors" ADD CONSTRAINT "agent_connectors_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "agent_workflows" ADD CONSTRAINT "agent_workflows_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "agent_workflows" ADD CONSTRAINT "agent_workflows_parent_version_id_agent_workflows_id_fk" FOREIGN KEY ("parent_version_id") REFERENCES "agent_workflows"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "agent_workflows" ADD CONSTRAINT "agent_workflows_created_by_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "admin_users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workflow_edges" ADD CONSTRAINT "workflow_edges_workflow_id_agent_workflows_id_fk" FOREIGN KEY ("workflow_id") REFERENCES "agent_workflows"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workflow_edges" ADD CONSTRAINT "workflow_edges_source_node_id_workflow_nodes_id_fk" FOREIGN KEY ("source_node_id") REFERENCES "workflow_nodes"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workflow_edges" ADD CONSTRAINT "workflow_edges_target_node_id_workflow_nodes_id_fk" FOREIGN KEY ("target_node_id") REFERENCES "workflow_nodes"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workflow_executions" ADD CONSTRAINT "workflow_executions_workflow_id_agent_workflows_id_fk" FOREIGN KEY ("workflow_id") REFERENCES "agent_workflows"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workflow_executions" ADD CONSTRAINT "workflow_executions_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workflow_node_executions" ADD CONSTRAINT "workflow_node_executions_execution_id_workflow_executions_id_fk" FOREIGN KEY ("execution_id") REFERENCES "workflow_executions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workflow_nodes" ADD CONSTRAINT "workflow_nodes_workflow_id_agent_workflows_id_fk" FOREIGN KEY ("workflow_id") REFERENCES "agent_workflows"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "workflow_nodes" ADD CONSTRAINT "workflow_nodes_connector_id_agent_connectors_id_fk" FOREIGN KEY ("connector_id") REFERENCES "agent_connectors"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
