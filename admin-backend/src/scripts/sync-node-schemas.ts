import postgres from 'postgres';
import * as dotenv from 'dotenv';

dotenv.config();

async function syncSchemas() {
    const connectionString = 'postgresql://postgres:postgres@127.0.0.1:5433/ai_query_platform';
    const sql = postgres(connectionString);

    console.log('🔄 Syncing AI node schemas to database...');

    try {
        await sql.begin(async (tx) => {
            // SQL Generator
            console.log('  Updating sql_generator schema...');
            await tx`
                UPDATE system_node_types
                SET config_schema = ${JSON.stringify({
                type: 'object',
                properties: {
                    system_prompt: {
                        type: 'string',
                        default: 'You are an expert SQL generator. Use the PROVIDED {{schema_context}} to generate a valid {{sql_dialect}} query. Only return the SQL code, nothing else.',
                        description: 'Custom system prompt. Use placeholders: {{schema_context}}, {{sql_dialect}}, {{current_date}}, {{chat_history}}'
                    },
                    additional_instructions: { type: 'string', description: 'Additional instructions to append (e.g., domain-specific rules)' },
                    model: { type: 'string', default: 'gpt-4o-mini', description: 'LLM model to use' },
                    temperature: { type: 'number', default: 0.1, minimum: 0, maximum: 1, description: 'LLM temperature' },
                    max_tokens: { type: 'number', default: 2000, description: 'Maximum response tokens' },
                    max_tables: { type: 'number', default: 15, description: 'Maximum tables in context' },
                    include_relationships: { type: 'boolean', default: true, description: 'Include FK relationships' },
                    enable_refinement: { type: 'boolean', default: true, description: 'Support query refinement' }
                }
            })}::jsonb
                WHERE node_type = 'sql_generator'
            `;

            // AI Message
            console.log('  Updating ai_message schema...');
            await tx`
                UPDATE system_node_types
                SET config_schema = ${JSON.stringify({
                type: 'object',
                properties: {
                    system_prompt: {
                        type: 'string',
                        default: 'You are a helpful and expert AI assistant.',
                        description: 'Custom system prompt for the AI agent'
                    },
                    model: { type: 'string', default: 'gpt-4o-mini' },
                    temperature: { type: 'number', default: 0.7 },
                    max_tokens: { type: 'number', default: 1024 }
                }
            })}::jsonb
                WHERE node_type = 'ai_message'
            `;

            // Orchestrator LLM
            console.log('  Updating orchestrator_llm schema...');
            await tx`
                UPDATE system_node_types
                SET config_schema = ${JSON.stringify({
                type: 'object',
                properties: {
                    system_prompt: {
                        type: 'string',
                        default: 'You are a conversation orchestrator. Determine the next logical step based on available actions.',
                        description: 'Orchestrator system prompt'
                    },
                    available_actions: { type: 'array', items: { type: 'string' } }
                }
            })}::jsonb
                WHERE node_type = 'orchestrator_llm'
            `;
        });

        console.log('✅ Schema synchronization completed successfully!');
    } catch (error) {
        console.error('❌ Schema sync failed:', error);
        process.exit(1);
    } finally {
        await sql.end();
    }
}

syncSchemas()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
