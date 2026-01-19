import postgres from 'postgres';
import * as dotenv from 'dotenv';

dotenv.config();

async function migrateData() {
    // Force 127.0.0.1:5433 as observed in docker-compose
    const connectionString = 'postgresql://postgres:postgres@127.0.0.1:5433/ai_query_platform';

    console.log('🔄 Starting Intent Classifier node migration...');
    console.log(`📡 Using connection string: ${connectionString.replace(/:([^:@]+)@/, ':****@')}`);

    const sql = postgres(connectionString);

    try {
        await sql.begin(async (tx) => {
            // 1. Update workflow_nodes node_type from ai_intent_detection to intent_classifier
            console.log('  Renaming node types in workflow_nodes...');
            await tx`
                UPDATE workflow_nodes 
                SET node_type = 'intent_classifier', 
                    display_name = 'Intent Classifier'
                WHERE node_type = 'ai_intent_detection'
            `;

            // 2. Update workflow_edges target_port from 'default' to 'input' for intent_classifier
            console.log('  Remapping target ports in workflow_edges...');
            await tx`
                UPDATE workflow_edges
                SET target_port = 'input'
                WHERE target_port = 'default'
                  AND target_node_id IN (
                    SELECT id FROM workflow_nodes 
                    WHERE node_type = 'intent_classifier'
                  )
            `;

            // 3. Update system_node_types registry
            console.log('  Renaming node types in system_node_types registry...');
            await tx`
                UPDATE system_node_types
                SET node_type = 'intent_classifier',
                    display_name = 'Intent Classifier',
                    input_ports = '[{"name": "input", "type": "string", "required": true, "description": "Text to classify"}]'::jsonb
                WHERE node_type = 'ai_intent_detection'
            `;

            // Also update input_ports if it's already intent_classifier but has 'default' port
            await tx`
                UPDATE system_node_types
                SET input_ports = '[{"name": "input", "type": "string", "required": true, "description": "Text to classify"}]'::jsonb
                WHERE node_type = 'intent_classifier'
            `;
        });

        console.log('✅ Intent Classifier Migration completed successfully');
    } catch (error) {
        console.error('❌ Migration failed:', error);
        throw error;
    } finally {
        await sql.end();
    }
}

migrateData()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
