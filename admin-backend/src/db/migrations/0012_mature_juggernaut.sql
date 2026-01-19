ALTER TABLE "agent_workflows" DROP CONSTRAINT "agent_workflows_parent_version_id_agent_workflows_id_fk";
--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "is_static" boolean DEFAULT false;