import { Injectable, OnModuleInit, Inject, Logger } from '@nestjs/common';
import { DRIZZLE, DrizzleDB } from '../drizzle.module';
import {
  adminUsers,
  sensitiveFieldRegistryGlobal,
  systemNodeTypes,
} from '../schema';
import { eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(@Inject(DRIZZLE) private db: DrizzleDB) {
    this.logger.log('SeedService initialized');
  }

  async onModuleInit() {
    this.logger.log('SeedService onModuleInit called');
    await this.seedAdmin();
    await this.seedGlobalSensitivityRules();
    await this.seedSystemNodeTypes();
  }

  async seedAdmin() {
    this.logger.log('Starting seedAdmin...');
    try {
      const email = 'admin@platform.local';
      this.logger.log(`Checking for existing user with email: ${email}`);

      const existingUser = await this.db
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.email, email))
        .limit(1);

      this.logger.log(`Found ${existingUser.length} existing users`);

      if (existingUser.length === 0) {
        this.logger.log(`Seeding default admin user: ${email}`);
        const salt = await bcrypt.genSalt(12);
        const passwordHash = await bcrypt.hash('SecureAdmin123!', salt);

        await this.db.insert(adminUsers).values({
          email,
          passwordHash,
          role: 'super_admin',
          firstName: 'System',
          lastName: 'Admin',
          isActive: true,
        });
        this.logger.log('Default admin user created successfully');
      }
    } catch (error) {
      this.logger.error('Failed to seed admin user', error);
    }
  }

  async seedGlobalSensitivityRules() {
    this.logger.log('Starting seedGlobalSensitivityRules...');
    try {
      const defaultRules = [
        {
          patternType: 'column_name',
          patternValue: 'password',
          patternRegex: '.*(password|passwd|pwd).*',
          sensitivityLevel: 'critical',
          maskingStrategy: 'full',
          description: 'Any column containing password',
        },
        {
          patternType: 'value_regex',
          patternValue: 'ssn',
          patternRegex: '^\\d{3}-?\\d{2}-?\\d{4}$',
          sensitivityLevel: 'critical',
          maskingStrategy: 'full',
          description: 'Social Security Numbers',
        },
        {
          patternType: 'value_regex',
          patternValue: 'api_key',
          patternRegex: '^sk-[a-zA-Z0-9]{48}$',
          sensitivityLevel: 'critical',
          maskingStrategy: 'full',
          description: 'API keys',
        },
        {
          patternType: 'value_regex',
          patternValue: 'credit_card',
          patternRegex: '^\\d{13,19}$',
          sensitivityLevel: 'critical',
          maskingStrategy: 'full',
          description: 'Credit card numbers',
        },
        {
          patternType: 'column_name',
          patternValue: 'email',
          patternRegex: '.*email.*',
          sensitivityLevel: 'medium',
          maskingStrategy: 'partial',
          description: 'Email addresses',
        },
        {
          patternType: 'column_name',
          patternValue: 'phone',
          patternRegex: '.*(phone|mobile|cell|fax).*',
          sensitivityLevel: 'medium',
          maskingStrategy: 'partial',
          description: 'Phone numbers',
        },
        {
          patternType: 'column_name',
          patternValue: 'address',
          patternRegex: '.*(address|street|city|zip|postal|state|province).*',
          sensitivityLevel: 'medium',
          maskingStrategy: 'partial',
          description: 'Physical addresses',
        },
        {
          patternType: 'column_name',
          patternValue: 'dob',
          patternRegex: '.*(dob|birth_date|date_of_birth).*',
          sensitivityLevel: 'high',
          maskingStrategy: 'redact',
          description: 'Dates of birth',
        },
        {
          patternType: 'value_regex',
          patternValue: 'iban',
          patternRegex: '.*(iban|bank_account|account_number).*',
          sensitivityLevel: 'critical',
          maskingStrategy: 'full',
          description: 'Bank account numbers (IBAN)',
        },
        {
          patternType: 'column_name',
          patternValue: 'driver_license',
          patternRegex: '.*(driver_license|dl_number).*',
          sensitivityLevel: 'critical',
          maskingStrategy: 'full',
          description: 'Driver license numbers',
        },
        {
          patternType: 'column_name',
          patternValue: 'passport',
          patternRegex: '.*(passport|passport_num).*',
          sensitivityLevel: 'critical',
          maskingStrategy: 'full',
          description: 'Passport numbers',
        },
        {
          patternType: 'value_regex',
          patternValue: 'ip_address',
          patternRegex: '^\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}$',
          sensitivityLevel: 'medium',
          maskingStrategy: 'partial',
          description: 'IP addresses',
        },
        {
          patternType: 'column_name',
          patternValue: 'mac_address',
          patternRegex: '.*(mac_address|mac_addr).*',
          sensitivityLevel: 'medium',
          maskingStrategy: 'partial',
          description: 'MAC addresses',
        },
        {
          patternType: 'value_regex',
          patternValue: 'jwt',
          patternRegex: '^eyJ[A-Za-z0-9-_]+\\.[A-Za-z0-9-_]+\\.[A-Za-z0-9-_]+$',
          sensitivityLevel: 'critical',
          maskingStrategy: 'full',
          description: 'JWT tokens',
        },
        {
          patternType: 'value_regex',
          patternValue: 'aws_key',
          patternRegex: '^AKIA[0-9A-Z]{16}$',
          sensitivityLevel: 'critical',
          maskingStrategy: 'full',
          description: 'AWS Access Keys',
        },
        {
          patternType: 'value_regex',
          patternValue: 'aws_secret',
          patternRegex: '^[A-Za-z0-9/+=]{40}$',
          sensitivityLevel: 'critical',
          maskingStrategy: 'full',
          description: 'AWS Secret Keys',
        },
        {
          patternType: 'column_name',
          patternValue: 'cvv',
          patternRegex: '.*(cvv|cvc|security_code).*',
          sensitivityLevel: 'critical',
          maskingStrategy: 'full',
          description: 'Card security codes',
        },
        {
          patternType: 'column_name',
          patternValue: 'salary',
          patternRegex: '.*(salary|compensation|pay).*',
          sensitivityLevel: 'high',
          maskingStrategy: 'full',
          description: 'Salary information',
        },
      ];

      for (const rule of defaultRules) {
        const existing = await this.db
          .select()
          .from(sensitiveFieldRegistryGlobal)
          .where(
            eq(sensitiveFieldRegistryGlobal.patternValue, rule.patternValue),
          )
          .limit(1);

        if (existing.length === 0) {
          this.logger.log(
            `Seeding global sensitivity rule: ${rule.patternValue}`,
          );
          // @ts-ignore
          await this.db.insert(sensitiveFieldRegistryGlobal).values(rule);
        }
      }
      this.logger.log('Global sensitivity rules seeded successfully');
    } catch (error) {
      this.logger.error('Failed to seed global sensitivity rules', error);
    }
  }

  async seedSystemNodeTypes() {
    this.logger.log('Starting seedSystemNodeTypes...');
    try {
      const mvpNodes = [
        // ============================================
        // TRIGGER NODES
        // ============================================
        {
          nodeType: 'chat_trigger',
          displayName: 'Chat Trigger',
          description:
            'Entry point for chat conversations. Captures user messages and initiates the workflow.',
          category: 'trigger',
          complexity: 'low',
          icon: 'MessageSquare',
          color: '#22c55e',
          inputPorts: [],
          outputPorts: [
            {
              name: 'default',
              type: 'any',
              description: 'User message and context',
            },
          ],
          outputStateFields: [
            'user_message',
            'session_id',
            'thread_id',
            'timestamp',
          ],
          isEntryPoint: true,
          isTerminal: false,
          supportsStreaming: true,
          isMvp: true,
        },
        {
          nodeType: 'webhook_trigger',
          displayName: 'Webhook Trigger',
          description:
            'Entry point for webhook-initiated workflows. Receives HTTP POST requests.',
          category: 'trigger',
          complexity: 'medium',
          icon: 'Webhook',
          color: '#22c55e',
          inputPorts: [],
          outputPorts: [
            { name: 'default', type: 'any', description: 'Webhook payload' },
          ],
          outputStateFields: ['webhook_payload', 'headers', 'method'],
          isEntryPoint: true,
          isTerminal: false,
          isMvp: true,
        },

        // ============================================
        // INPUT NODES
        // ============================================
        {
          nodeType: 'text_input',
          displayName: 'Text Input',
          description:
            'Provides static or templated text input to the workflow.',
          category: 'input',
          complexity: 'low',
          icon: 'Type',
          color: '#3b82f6',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: false,
              description: 'Optional context',
            },
          ],
          outputPorts: [
            { name: 'default', type: 'string', description: 'Text output' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              text: {
                type: 'string',
                description:
                  'Static text or template with {{variable}} placeholders',
              },
            },
          },
          outputStateFields: ['text_output'],
          isMvp: true,
        },

        // ============================================
        // AI/LLM NODES
        // ============================================
        {
          nodeType: 'ai_message',
          displayName: 'AI Message',
          description:
            'Generate an AI response using LLM. Supports custom prompts and context.',
          category: 'ai_llm',
          complexity: 'medium',
          icon: 'Brain',
          color: '#8b5cf6',
          inputPorts: [
            {
              name: 'input',
              type: 'any',
              required: true,
              description: 'Workflow input',
            },
          ],
          outputPorts: [
            { name: 'default', type: 'any', description: 'Workflow output' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              system_prompt: {
                type: 'string',
                default:
                  "You are a helpful and expert AI assistant. Respond to the user's message in a clear and concise manner.",
                description: 'System prompt for the LLM',
              },
              model: {
                type: 'string',
                default: 'gpt-4o-mini',
                description: 'Model to use (optional, uses default if not set)',
              },
              temperature: {
                type: 'number',
                minimum: 0,
                maximum: 2,
                default: 0.7,
                description: 'LLM temperature (creativity)',
              },
              max_tokens: {
                type: 'integer',
                minimum: 1,
                maximum: 4096,
                default: 1000,
                description: 'Maximum response tokens',
              },
              include_chat_history: {
                type: 'boolean',
                default: true,
                description: 'Include conversation history in context',
              },
              include_variables: {
                type: 'boolean',
                default: true,
                description: 'Include workflow variables in context',
              },
            },
          },
          requiredStateFields: ['user_message'],
          outputStateFields: ['response_text', 'chat_history', 'token_usage'],
          supportsStreaming: true,
          isMvp: true,
        },
        {
          nodeType: 'orchestrator_llm',
          displayName: 'Orchestrator LLM',
          description:
            'Central decision-making LLM that determines next actions and routes the conversation.',
          category: 'ai_llm',
          complexity: 'high',
          icon: 'Brain',
          color: '#8b5cf6',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: true,
              description: 'Current state and context',
            },
          ],
          outputPorts: [
            {
              name: 'default',
              type: 'any',
              description: 'Orchestrator decision',
            },
            { name: 'action', type: 'string', description: 'Selected action' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              system_prompt: {
                type: 'string',
                default:
                  'You are a conversation orchestrator. Determine the next logical step based on available actions.',
                description: 'Orchestrator system prompt',
              },
              available_actions: { type: 'array', items: { type: 'string' } },
            },
          },
          requiredStateFields: ['user_message', 'conversation_history'],
          outputStateFields: [
            'orchestrator_decision',
            'selected_action',
            'reasoning',
          ],
          supportsConditionalRouting: true,
          isMvp: true,
        },
        {
          nodeType: 'intent_classifier',
          displayName: 'Intent Detection',
          description:
            'Classify user intent from message. Routes to different paths based on intent.',
          category: 'ai_llm',
          complexity: 'medium',
          icon: 'Target',
          color: '#8b5cf6',
          inputPorts: [
            { name: 'input', type: 'any', description: 'Workflow input' },
          ],
          outputPorts: [
            {
              name: 'output',
              type: 'any',
              description: 'Classification results',
            },
          ],
          configSchema: {
            type: 'object',
            properties: {
              intents: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    description: { type: 'string' },
                    examples: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['name', 'description'],
                },
                description: 'List of intents to detect',
              },
              confidence_threshold: {
                type: 'number',
                minimum: 0,
                maximum: 1,
                default: 0.7,
                description: 'Minimum confidence to accept classification',
              },
              fallback_intent: {
                type: 'string',
                default: 'unknown',
                description: 'Intent to use when confidence is below threshold',
              },
              temperature: {
                type: 'number',
                default: 0.3,
                description:
                  'Lower temperature for more consistent classification',
              },
            },
            required: ['intents'],
          },
          requiredStateFields: ['user_message'],
          outputStateFields: ['intent', 'confidence', 'routing_decision'],
          supportsConditionalRouting: true,
          routingOutputs: [],
          isMvp: true,
        },
        {
          nodeType: 'ai_entity_extraction',
          displayName: 'Entity Extraction',
          description:
            'Extract structured data from user message (names, dates, numbers, etc.)',
          category: 'ai_llm',
          complexity: 'medium',
          icon: 'Scan',
          color: '#8b5cf6',
          inputPorts: [
            { name: 'input', type: 'any', description: 'Workflow input' },
          ],
          outputPorts: [
            { name: 'default', type: 'any', description: 'Workflow output' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              entity_schema: {
                type: 'object',
                description: 'JSON Schema defining entities to extract',
                additionalProperties: {
                  type: 'object',
                  properties: {
                    type: { type: 'string' },
                    description: { type: 'string' },
                    required: { type: 'boolean' },
                  },
                },
              },
              extraction_instructions: {
                type: 'string',
                description: 'Additional instructions for extraction',
              },
              temperature: {
                type: 'number',
                default: 0.2,
                description: 'Lower temperature for precise extraction',
              },
              store_in_variables: {
                type: 'boolean',
                default: true,
                description: 'Store extracted entities in workflow variables',
              },
            },
            required: ['entity_schema'],
          },
          requiredStateFields: ['user_message'],
          outputStateFields: ['entities', 'variables'],
          isMvp: true,
        },

        // ============================================
        // DATA NODES
        // ============================================
        {
          nodeType: 'knowledge_base_query',
          displayName: 'Knowledge Base Query',
          description:
            'Search knowledge base for relevant context using semantic search (RAG).',
          category: 'data',
          complexity: 'medium',
          icon: 'BookOpen',
          color: '#10b981',
          inputPorts: [
            {
              name: 'input',
              type: 'any',
              required: false,
              description: 'Workflow input',
            },
          ],
          outputPorts: [
            { name: 'found', type: 'any', description: 'Context found' },
            {
              name: 'not_found',
              type: 'any',
              description: 'No relevant context found',
            },
            { name: 'error', type: 'any', description: 'Search failed' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              top_k: {
                type: 'integer',
                default: 5,
                minimum: 1,
                maximum: 20,
                title: 'Top K Results',
                description: 'Number of similar chunks to retrieve',
              },
              similarity_threshold: {
                type: 'number',
                default: 0.7,
                minimum: 0,
                maximum: 1,
                title: 'Similarity Threshold',
                description: 'Minimum similarity score (0-1) for results',
              },
              document_ids: {
                type: 'array',
                items: { type: 'string' },
                title: 'Select Documents',
                description:
                  'Choose specific documents to search (leave empty to search all)',
                'x-component': 'document-multiselect',
              },
              latest_only: {
                type: 'boolean',
                default: true,
                title: 'Latest Versions Only',
                description:
                  'Only search in the latest version of each document',
              },
              context_template: {
                type: 'string',
                default:
                  '### Retrieved Context ###\n\n{chunks}\n\n### End Context ###',
                title: 'Context Template',
                description:
                  'Template for formatting retrieved context. Use {chunks} placeholder.',
              },
              include_sources: {
                type: 'boolean',
                default: true,
                title: 'Include Sources',
                description: 'Include source document references in output',
              },
              query_source: {
                type: 'string',
                enum: ['user_message', 'variable'],
                default: 'user_message',
                title: 'Query Source',
                description: 'Where to get the search query from',
              },
              output_variable: {
                type: 'string',
                default: 'retrieved_context',
                title: 'Output Variable',
                description: 'Variable name to store the retrieved context',
              },
            },
          },
          requiredStateFields: ['organization_id'],
          outputStateFields: [
            'retrieved_context',
            'source_documents',
            'variables',
            'routing_decision',
          ],
          supportsConditionalRouting: true,
          routingOutputs: ['found', 'not_found', 'error'],
          isMvp: true,
        },
        {
          nodeType: 'sql_query',
          displayName: 'SQL Query',
          description:
            'Executes SQL query against configured database and returns results.',
          category: 'data',
          complexity: 'medium',
          icon: 'Database',
          color: '#f59e0b',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: false,
              description: 'Query parameters',
            },
          ],
          outputPorts: [
            { name: 'default', type: 'array', description: 'Query results' },
            { name: 'error', type: 'any', description: 'Error output' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'SQL query with {{param}} placeholders',
              },
              timeout: { type: 'number', default: 30000 },
            },
          },
          outputStateFields: ['query_results', 'row_count', 'execution_time'],
          requiresConnector: 'database',
          isMvp: true,
        },
        {
          nodeType: 'data_transform',
          displayName: 'Data Transform',
          description:
            'Transforms data using mapping rules, JSONPath, or JavaScript expressions.',
          category: 'data',
          complexity: 'medium',
          icon: 'Shuffle',
          color: '#f59e0b',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: true,
              description: 'Input data',
            },
          ],
          outputPorts: [
            { name: 'default', type: 'any', description: 'Transformed data' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              transformType: {
                type: 'string',
                enum: ['mapping', 'jsonpath', 'javascript'],
              },
              mappings: { type: 'object', description: 'Field mappings' },
            },
          },
          outputStateFields: ['transformed_data'],
          isMvp: false, // Not implemented in runtime yet
        },
        {
          nodeType: 'cache_operation',
          displayName: 'Cache Operation',
          description:
            'Read from or write to cache storage for performance optimization.',
          category: 'data',
          complexity: 'low',
          icon: 'HardDrive',
          color: '#f59e0b',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: false,
              description: 'Data to cache (for write)',
            },
          ],
          outputPorts: [
            { name: 'hit', type: 'any', description: 'Cache hit output' },
            { name: 'miss', type: 'any', description: 'Cache miss output' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              operation: { type: 'string', enum: ['read', 'write', 'delete'] },
              key: { type: 'string', description: 'Cache key template' },
              ttl: { type: 'number', default: 3600 },
            },
          },
          outputStateFields: ['cache_result', 'cache_hit'],
          supportsConditionalRouting: true,
          isMvp: true,
        },

        // ============================================
        // LOGIC NODES
        // ============================================
        {
          nodeType: 'condition',
          displayName: 'Condition',
          description:
            'Simple if/else branching based on a condition expression.',
          category: 'logic',
          complexity: 'low',
          icon: 'GitBranch',
          color: '#ec4899',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: true,
              description: 'Input to evaluate',
            },
          ],
          outputPorts: [
            { name: 'true', type: 'any', description: 'Condition met' },
            { name: 'false', type: 'any', description: 'Condition not met' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              expression: {
                type: 'string',
                description: 'Condition expression',
              },
              operator: {
                type: 'string',
                enum: [
                  'equals',
                  'not_equals',
                  'contains',
                  'greater_than',
                  'less_than',
                  'is_empty',
                  'is_not_empty',
                ],
              },
            },
          },
          supportsConditionalRouting: true,
          routingOutputs: ['true', 'false'],
          isMvp: true,
        },
        {
          nodeType: 'switch_router',
          displayName: 'Switch/Router',
          description:
            'Multi-way routing based on value matching or expression evaluation.',
          category: 'logic',
          complexity: 'medium',
          icon: 'GitMerge',
          color: '#ec4899',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: true,
              description: 'Value to switch on',
            },
          ],
          outputPorts: [
            { name: 'case_1', type: 'any', description: 'First case' },
            { name: 'case_2', type: 'any', description: 'Second case' },
            { name: 'default', type: 'any', description: 'Default case' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              switchField: {
                type: 'string',
                description: 'Field to switch on',
              },
              cases: { type: 'array', items: { type: 'object' } },
            },
          },
          supportsConditionalRouting: true,
          isMvp: false, // Not implemented - use switch instead
        },
        {
          nodeType: 'loop',
          displayName: 'Loop',
          description:
            'Iterates over array items, executing connected nodes for each item.',
          category: 'logic',
          complexity: 'medium',
          icon: 'Repeat',
          color: '#ec4899',
          inputPorts: [
            {
              name: 'default',
              type: 'array',
              required: true,
              description: 'Array to iterate',
            },
          ],
          outputPorts: [
            { name: 'item', type: 'any', description: 'Current item' },
            {
              name: 'done',
              type: 'array',
              description: 'All results after completion',
            },
          ],
          configSchema: {
            type: 'object',
            properties: {
              maxIterations: { type: 'number', default: 100 },
              parallelExecution: { type: 'boolean', default: false },
            },
          },
          outputStateFields: ['current_item', 'current_index', 'loop_results'],
          isMvp: true,
        },
        {
          nodeType: 'merge',
          displayName: 'Merge',
          description: 'Merges multiple branches back into a single flow.',
          category: 'logic',
          complexity: 'low',
          icon: 'GitPullRequest',
          color: '#ec4899',
          inputPorts: [
            {
              name: 'input_1',
              type: 'any',
              required: false,
              description: 'First input',
            },
            {
              name: 'input_2',
              type: 'any',
              required: false,
              description: 'Second input',
            },
          ],
          outputPorts: [
            { name: 'default', type: 'any', description: 'Merged output' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              mergeStrategy: {
                type: 'string',
                enum: ['wait_all', 'first_complete', 'combine'],
              },
            },
          },
          outputStateFields: ['merged_data'],
          isMvp: false, // Not implemented in runtime yet
        },

        // ============================================
        // INTEGRATION NODES
        // ============================================
        {
          nodeType: 'api_call',
          displayName: 'API Call',
          description:
            'Makes HTTP requests to external APIs with configurable method, headers, and body.',
          category: 'integration',
          complexity: 'medium',
          icon: 'Globe',
          color: '#06b6d4',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: false,
              description: 'Request body or parameters',
            },
          ],
          outputPorts: [
            {
              name: 'success',
              type: 'any',
              description: 'Successful response',
            },
            { name: 'error', type: 'any', description: 'Error response' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              url: { type: 'string', description: 'API endpoint URL' },
              method: {
                type: 'string',
                enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
              },
              headers: { type: 'object' },
              timeout: { type: 'number', default: 30000 },
            },
          },
          outputStateFields: [
            'api_response',
            'status_code',
            'response_headers',
          ],
          supportsConditionalRouting: true,
          isMvp: true,
        },

        // ============================================
        // COMMUNICATION NODES
        // ============================================
        {
          nodeType: 'email_sender',
          displayName: 'Email Sender',
          description:
            'Sends emails using configured SMTP or email service provider.',
          category: 'communication',
          complexity: 'medium',
          icon: 'Mail',
          color: '#14b8a6',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: true,
              description: 'Email data',
            },
          ],
          outputPorts: [
            {
              name: 'success',
              type: 'any',
              description: 'Email sent successfully',
            },
            { name: 'error', type: 'any', description: 'Send failed' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              to: { type: 'string', description: 'Recipient email' },
              subject: {
                type: 'string',
                description: 'Email subject template',
              },
              body: { type: 'string', description: 'Email body template' },
              isHtml: { type: 'boolean', default: false },
            },
          },
          outputStateFields: ['email_sent', 'message_id'],
          requiresConnector: 'email',
          supportsConditionalRouting: true,
          isMvp: true,
        },

        // ============================================
        // HUMAN HANDOFF NODES
        // ============================================
        {
          nodeType: 'human_review',
          displayName: 'Human Review',
          description:
            'Pauses workflow and requests human review or approval before continuing.',
          category: 'human_handoff',
          complexity: 'medium',
          icon: 'UserCheck',
          color: '#f97316',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: true,
              description: 'Data for review',
            },
          ],
          outputPorts: [
            { name: 'approved', type: 'any', description: 'Review approved' },
            { name: 'rejected', type: 'any', description: 'Review rejected' },
            {
              name: 'modified',
              type: 'any',
              description: 'Review with modifications',
            },
          ],
          configSchema: {
            type: 'object',
            properties: {
              reviewPrompt: {
                type: 'string',
                description: 'Instructions for reviewer',
              },
              timeout: {
                type: 'number',
                description: 'Auto-escalation timeout in minutes',
              },
              assignTo: {
                type: 'string',
                description: 'Assigned reviewer or group',
              },
            },
          },
          outputStateFields: [
            'review_decision',
            'reviewer_notes',
            'review_timestamp',
          ],
          supportsConditionalRouting: true,
          routingOutputs: ['approved', 'rejected', 'modified'],
          isMvp: true,
        },

        // ============================================
        // UTILITY NODES
        // ============================================
        {
          nodeType: 'response_formatter',
          displayName: 'Response Formatter',
          description:
            'Formats and structures the final response using templates.',
          category: 'utility',
          complexity: 'low',
          icon: 'FileText',
          color: '#64748b',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: true,
              description: 'Data to format',
            },
          ],
          outputPorts: [
            {
              name: 'default',
              type: 'string',
              description: 'Formatted output',
            },
          ],
          configSchema: {
            type: 'object',
            properties: {
              template: {
                type: 'string',
                description: 'Output template with {{variable}} placeholders',
              },
              format: {
                type: 'string',
                enum: ['text', 'markdown', 'html', 'json'],
              },
            },
          },
          outputStateFields: ['formatted_response'],
          isMvp: false, // Not implemented in runtime yet
        },
        {
          nodeType: 'error_handler',
          displayName: 'Error Handler',
          description:
            'Catches and handles errors from connected nodes with retry or fallback logic.',
          category: 'utility',
          complexity: 'medium',
          icon: 'AlertCircle',
          color: '#ef4444',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: true,
              description: 'Node to monitor',
            },
          ],
          outputPorts: [
            {
              name: 'success',
              type: 'any',
              description: 'Successful execution',
            },
            { name: 'error', type: 'any', description: 'Error occurred' },
            { name: 'retry', type: 'any', description: 'Retry attempt' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              retryCount: { type: 'number', default: 3 },
              retryDelay: { type: 'number', default: 1000 },
              fallbackValue: { type: 'any' },
            },
          },
          outputStateFields: ['error_details', 'retry_count'],
          supportsConditionalRouting: true,
          isMvp: false, // Not implemented in runtime yet
        },
        {
          nodeType: 'set_variable',
          displayName: 'Set Variable',
          description: 'Sets or updates variables in the workflow state.',
          category: 'utility',
          complexity: 'low',
          icon: 'Variable',
          color: '#64748b',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: false,
              description: 'Optional input value',
            },
          ],
          outputPorts: [
            {
              name: 'default',
              type: 'any',
              description: 'Pass-through output',
            },
          ],
          configSchema: {
            type: 'object',
            properties: {
              variables: {
                type: 'object',
                description: 'Key-value pairs to set',
              },
            },
          },
          isMvp: true,
        },
        {
          nodeType: 'end_conversation',
          displayName: 'End Conversation',
          description: 'Terminal node that marks the end of a workflow branch.',
          category: 'utility',
          complexity: 'low',
          icon: 'Square',
          color: '#64748b',
          inputPorts: [
            {
              name: 'input',
              type: 'any',
              required: true,
              description: 'Final output',
            },
          ],
          outputPorts: [],
          configSchema: {
            type: 'object',
            properties: {
              returnValue: {
                type: 'string',
                description: 'State field to return as final response',
              },
            },
          },
          isEntryPoint: false,
          isTerminal: true,
          isMvp: true,
        },
        {
          nodeType: 'json_parser',
          displayName: 'JSON Parser',
          description:
            'Parses JSON strings and extracts values using JSONPath expressions.',
          category: 'utility',
          complexity: 'low',
          icon: 'Braces',
          color: '#64748b',
          inputPorts: [
            {
              name: 'default',
              type: 'string',
              required: true,
              description: 'JSON string to parse',
            },
          ],
          outputPorts: [
            { name: 'default', type: 'any', description: 'Parsed object' },
            { name: 'error', type: 'any', description: 'Parse error' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              jsonPath: {
                type: 'string',
                description: 'JSONPath expression to extract',
              },
            },
          },
          outputStateFields: ['parsed_json'],
          supportsConditionalRouting: true,
          isMvp: true,
        },
        {
          nodeType: 'code_executor',
          displayName: 'Code Executor',
          description:
            'Executes custom JavaScript/Python code for complex transformations.',
          category: 'utility',
          complexity: 'high',
          icon: 'Code',
          color: '#64748b',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: false,
              description: 'Input data available as "input"',
            },
          ],
          outputPorts: [
            {
              name: 'default',
              type: 'any',
              description: 'Code execution result',
            },
            { name: 'error', type: 'any', description: 'Execution error' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              language: { type: 'string', enum: ['javascript', 'python'] },
              code: { type: 'string', description: 'Code to execute' },
              timeout: { type: 'number', default: 5000 },
            },
          },
          outputStateFields: ['code_result'],
          supportsConditionalRouting: true,
          isMvp: true,
        },
        {
          nodeType: 'wait_delay',
          displayName: 'Wait/Delay',
          description: 'Pauses workflow execution for a specified duration.',
          category: 'utility',
          complexity: 'low',
          icon: 'Clock',
          color: '#64748b',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: true,
              description: 'Input to pass through',
            },
          ],
          outputPorts: [
            {
              name: 'default',
              type: 'any',
              description: 'Pass-through after delay',
            },
          ],
          configSchema: {
            type: 'object',
            properties: {
              delayMs: {
                type: 'number',
                default: 1000,
                description: 'Delay in milliseconds',
              },
              delayType: {
                type: 'string',
                enum: ['fixed', 'random'],
                default: 'fixed',
              },
            },
          },
          isMvp: true,
        },
        {
          nodeType: 'sub_workflow',
          displayName: 'Sub-workflow',
          description:
            'Executes another workflow as a sub-routine within the current workflow.',
          category: 'utility',
          complexity: 'high',
          icon: 'Workflow',
          color: '#64748b',
          inputPorts: [
            {
              name: 'default',
              type: 'any',
              required: false,
              description: 'Input to sub-workflow',
            },
          ],
          outputPorts: [
            {
              name: 'default',
              type: 'any',
              description: 'Sub-workflow output',
            },
            { name: 'error', type: 'any', description: 'Sub-workflow error' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              workflowId: {
                type: 'string',
                description: 'ID of workflow to execute',
              },
              inputMapping: {
                type: 'object',
                description: 'Map current state to sub-workflow input',
              },
            },
          },
          outputStateFields: ['sub_workflow_result'],
          supportsConditionalRouting: true,
          isMvp: true,
        },

        // ============================================
        // SQL QUERY BUILDER NODES
        // ============================================
        {
          nodeType: 'db_connector',
          displayName: 'Database Connector',
          description:
            'Connect to an external database (MySQL, PostgreSQL) and load schema information.',
          category: 'integration',
          complexity: 'medium',
          icon: 'Database',
          color: '#10b981',
          inputPorts: [
            {
              name: 'input',
              type: 'any',
              required: false,
              description: 'Workflow input',
            },
          ],
          outputPorts: [
            {
              name: 'connected',
              type: 'any',
              description: 'Connection successful',
            },
            { name: 'error', type: 'any', description: 'Connection failed' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              connection_name: {
                type: 'string',
                description: 'Friendly name for this database connection',
              },
              db_type: {
                type: 'string',
                enum: ['mysql', 'postgresql', 'mssql'],
                default: 'postgresql',
              },
              use_connector: {
                type: 'boolean',
                default: true,
                description: 'Use pre-configured connector',
              },
              test_on_connect: { type: 'boolean', default: true },
              cache_schema: { type: 'boolean', default: true },
              schema_cache_ttl_minutes: { type: 'number', default: 60 },
            },
          },
          requiredStateFields: ['agent_id'],
          outputStateFields: [
            'db_connection_config',
            'sql_dialect',
            'schema_metadata',
            'routing_decision',
          ],
          supportsConditionalRouting: true,
          routingOutputs: ['connected', 'error'],
          requiresConnector: 'database',
          isMvp: true,
        },
        {
          nodeType: 'sql_generator',
          displayName: 'SQL Generator',
          description:
            'Generate SQL queries from natural language using AI. Includes automatic schema search.',
          category: 'ai_llm',
          complexity: 'high',
          icon: 'Sparkles',
          color: '#8b5cf6',
          inputPorts: [
            {
              name: 'input',
              type: 'any',
              required: true,
              description: 'Workflow input with user message',
            },
          ],
          outputPorts: [
            {
              name: 'generated',
              type: 'any',
              description: 'SQL generated successfully',
            },
            {
              name: 'no_match',
              type: 'any',
              description: 'No relevant tables found',
            },
            { name: 'error', type: 'any', description: 'Generation failed' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              system_prompt: {
                type: 'string',
                default:
                  'You are an expert SQL generator. Use the PROVIDED {{schema_context}} to generate a valid {{sql_dialect}} query. Only return the SQL code, nothing else.',
                description:
                  'Custom system prompt. Use placeholders: {{schema_context}}, {{sql_dialect}}, {{current_date}}, {{chat_history}}',
              },
              additional_instructions: {
                type: 'string',
                description:
                  'Additional instructions to append (e.g., domain-specific rules)',
              },
              model: {
                type: 'string',
                default: 'gpt-4o-mini',
                description: 'LLM model to use',
              },
              temperature: {
                type: 'number',
                default: 0.1,
                minimum: 0,
                maximum: 1,
                description: 'LLM temperature',
              },
              max_tokens: {
                type: 'number',
                default: 2000,
                description: 'Maximum response tokens',
              },
              max_tables: {
                type: 'number',
                default: 15,
                description: 'Maximum tables in context',
              },
              include_relationships: {
                type: 'boolean',
                default: true,
                description: 'Include FK relationships',
              },
              enable_refinement: {
                type: 'boolean',
                default: true,
                description: 'Support query refinement',
              },
            },
          },
          requiredStateFields: [
            'user_message',
            'schema_metadata',
            'sql_dialect',
          ],
          outputStateFields: [
            'generated_sql',
            'sql_explanation',
            'relevant_schema',
            'routing_decision',
          ],
          supportsConditionalRouting: true,
          routingOutputs: ['generated', 'no_match', 'error'],
          supportsStreaming: true,
          isMvp: true,
        },
        {
          nodeType: 'sql_validator',
          displayName: 'SQL Validator',
          description:
            'Validate SQL queries for security, syntax, and schema correctness. Supports automatic correction.',
          category: 'security',
          complexity: 'medium',
          icon: 'ShieldCheck',
          color: '#ef4444',
          inputPorts: [
            {
              name: 'input',
              type: 'any',
              required: true,
              description: 'Input with generated SQL',
            },
          ],
          outputPorts: [
            {
              name: 'valid',
              type: 'any',
              description: 'SQL is valid and safe',
            },
            { name: 'invalid', type: 'any', description: 'SQL has errors' },
            {
              name: 'retry',
              type: 'any',
              description: 'SQL was corrected, re-validate',
            },
            { name: 'error', type: 'any', description: 'Unrecoverable error' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              enable_sandbox: { type: 'boolean', default: true },
              enable_schema_validation: { type: 'boolean', default: true },
              enable_auto_correction: { type: 'boolean', default: true },
              max_correction_attempts: {
                type: 'number',
                default: 3,
                minimum: 1,
                maximum: 5,
              },
              forbidden_keywords: {
                type: 'array',
                items: { type: 'string' },
                default: [
                  'DROP',
                  'DELETE',
                  'UPDATE',
                  'INSERT',
                  'ALTER',
                  'TRUNCATE',
                ],
              },
            },
          },
          requiredStateFields: ['generated_sql', 'sql_dialect'],
          outputStateFields: [
            'validation_success',
            'validation_errors',
            'generated_sql',
            'correction_note',
            'routing_decision',
          ],
          supportsConditionalRouting: true,
          routingOutputs: ['valid', 'invalid', 'retry', 'error'],
          isMvp: true,
        },
        {
          nodeType: 'excel_exporter',
          displayName: 'Excel Exporter',
          description:
            'Export query results to Excel format for download. Generates styled spreadsheets.',
          category: 'document',
          complexity: 'low',
          icon: 'FileSpreadsheet',
          color: '#22c55e',
          inputPorts: [
            {
              name: 'input',
              type: 'any',
              required: true,
              description: 'Input with query results',
            },
          ],
          outputPorts: [
            { name: 'exported', type: 'any', description: 'Export successful' },
            { name: 'no_data', type: 'any', description: 'No data to export' },
            { name: 'error', type: 'any', description: 'Export failed' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              sheet_name: { type: 'string', default: 'Query Results' },
              include_headers: { type: 'boolean', default: true },
              auto_fit_columns: { type: 'boolean', default: true },
              format_dates: { type: 'boolean', default: true },
              format_numbers: { type: 'boolean', default: true },
              header_style: {
                type: 'string',
                enum: ['bold', 'colored', 'none'],
                default: 'colored',
              },
              max_rows: { type: 'number', default: 50000 },
              filename_template: {
                type: 'string',
                default: 'export_{timestamp}',
              },
            },
          },
          requiredStateFields: ['query_results'],
          outputStateFields: [
            'excel_data',
            'excel_filename',
            'excel_download_url',
            'routing_decision',
          ],
          supportsConditionalRouting: true,
          routingOutputs: ['exported', 'no_data', 'error'],
          isMvp: true,
        },
        {
          nodeType: 'query_history',
          displayName: 'Query History',
          description:
            'Track and manage query execution history for context and analytics.',
          category: 'data',
          complexity: 'low',
          icon: 'History',
          color: '#6366f1',
          inputPorts: [
            {
              name: 'input',
              type: 'any',
              required: false,
              description: 'Workflow input',
            },
          ],
          outputPorts: [
            {
              name: 'output',
              type: 'any',
              description: 'History operation complete',
            },
            { name: 'error', type: 'any', description: 'Operation failed' },
          ],
          configSchema: {
            type: 'object',
            properties: {
              operation: {
                type: 'string',
                enum: ['save', 'load_previous', 'get_session_history'],
                default: 'save',
              },
              max_history_items: { type: 'number', default: 10 },
              include_results: { type: 'boolean', default: false },
              session_scope: { type: 'boolean', default: true },
            },
          },
          requiredStateFields: ['agent_id'],
          outputStateFields: [
            'query_history_id',
            'previous_queries',
            'previous_sql',
            'routing_decision',
          ],
          supportsConditionalRouting: true,
          routingOutputs: ['output', 'error'],
          isMvp: true,
        },
      ];

      for (const node of mvpNodes) {
        const existing = await this.db
          .select()
          .from(systemNodeTypes)
          .where(eq(systemNodeTypes.nodeType, node.nodeType))
          .limit(1);

        if (existing.length === 0) {
          this.logger.log(`Seeding system node type: ${node.nodeType}`);
          // @ts-ignore
          await this.db.insert(systemNodeTypes).values({
            ...node,
            isSystem: true,
            isActive: true,
          } as any);
        } else {
          this.logger.log(`Updating system node type: ${node.nodeType}`);
          // @ts-ignore
          await this.db
            .update(systemNodeTypes)
            .set({
              ...node,
              isSystem: true,
              isActive: true,
            } as any)
            .where(eq(systemNodeTypes.nodeType, node.nodeType));
        }
      }
      this.logger.log(
        `System node types seeded successfully (${mvpNodes.length} MVP nodes)`,
      );
    } catch (error) {
      this.logger.error('Failed to seed system node types', error);
    }
  }
}
