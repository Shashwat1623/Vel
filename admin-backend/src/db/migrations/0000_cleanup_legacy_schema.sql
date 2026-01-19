-- Drop SQL-specific Agent Configuration
DROP TABLE IF EXISTS "agent_schema_embeddings" CASCADE;
DROP TABLE IF EXISTS "agent_additional_metadata" CASCADE;
DROP TABLE IF EXISTS "sensitive_field_registry_global" CASCADE;
DROP TABLE IF EXISTS "sensitive_field_registry_agent" CASCADE;
DROP TABLE IF EXISTS "forbidden_fields" CASCADE;
DROP TABLE IF EXISTS "agent_external_db_credentials" CASCADE;
DROP TABLE IF EXISTS "agent_tables" CASCADE;
DROP TABLE IF EXISTS "agent_columns" CASCADE;
DROP TABLE IF EXISTS "agent_relationships" CASCADE;

-- Drop Query History & Execution Logs
DROP TABLE IF EXISTS "query_pipeline_execution" CASCADE;
DROP TABLE IF EXISTS "query_llm_calls" CASCADE;
DROP TABLE IF EXISTS "query_history" CASCADE;
DROP TABLE IF EXISTS "chat_sessions" CASCADE;

-- Clean up Agents Table
ALTER TABLE "agents" 
  DROP COLUMN IF EXISTS "system_prompt_override",
  DROP COLUMN IF EXISTS "max_results_limit",
  DROP COLUMN IF EXISTS "timeout_seconds",
  DROP COLUMN IF EXISTS "disabled_sensitivity_rules",
  DROP COLUMN IF EXISTS "is_static",
  DROP COLUMN IF EXISTS "custom_dictionary";

-- Add Generic Agent Fields
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='agents' AND column_name='type') THEN 
        ALTER TABLE "agents" ADD COLUMN "type" VARCHAR(50) DEFAULT 'INTAKE';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='agents' AND column_name='config') THEN 
        ALTER TABLE "agents" ADD COLUMN "config" JSONB DEFAULT '{}';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='agents' AND column_name='published') THEN 
        ALTER TABLE "agents" ADD COLUMN "published" BOOLEAN DEFAULT FALSE;
    END IF;
END $$;
