import postgres from 'postgres';
import * as dotenv from 'dotenv';

dotenv.config();

async function migrateData() {
    // Force 127.0.0.1:5433 as observed in docker-compose
    const connectionString = 'postgresql://postgres:postgres@127.0.0.1:5433/ai_query_platform';

    console.log('🔄 Starting node type and port migration...');
    console.log(`📡 Using connection string: ${connectionString.replace(/:([^:@]+)@/, ':****@')}`);
    console.log('🌍 Environment DATABASE_URL:', process.env.DATABASE_URL ? 'Set' : 'Not set');

    const sql = postgres(connectionString);

    try {
        await sql.begin(async (tx) => {
            // 1. Update workflow_nodes node_type
            console.log('  Renaming node types in workflow_nodes...');
            await tx`
                UPDATE workflow_nodes 
                SET node_type = 'ai_message', 
                    display_name = 'AI Message'
                WHERE node_type = 'chat_response'
            `;

            await tx`
                UPDATE workflow_nodes 
                SET node_type = 'end_conversation', 
                    display_name = 'End Conversation'
                WHERE node_type = 'end_node'
            `;

            // 2. Update workflow_edges target_port from 'default' to 'input' for new types
            console.log('  Remapping target ports in workflow_edges...');
            // We need to find edges pointing to the renamed nodes
            await tx`
                UPDATE workflow_edges
                SET target_port = 'input'
                WHERE target_port = 'default'
                  AND target_node_id IN (
                    SELECT id FROM workflow_nodes 
                    WHERE node_type IN ('ai_message', 'end_conversation')
                  )
            `;

            // 3. Update system_node_types registry
            console.log('  Renaming node types in system_node_types registry...');
            await tx`
                UPDATE system_node_types
                SET node_type = 'ai_message',
                    display_name = 'AI Message',
                    input_ports = '[{"name": "input", "type": "any", "required": true, "description": "Input context and messages"}]'::jsonb
                WHERE node_type = 'chat_response'
            `;

            await tx`
                UPDATE system_node_types
                SET node_type = 'end_conversation',
                    display_name = 'End Conversation',
                    input_ports = '[{"name": "input", "type": "any", "required": true, "description": "Final output"}]'::jsonb
                WHERE node_type = 'end_node'
            `;

            // 4. (Optional) Sync config schema if needed, but the above is most critical
        });

        console.log('✅ Migration completed successfully');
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
