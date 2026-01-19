import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import {
  Zap,
  Webhook,
  Type,
  ListChecks,
  HelpCircle,
  Brain,
  Target,
  Tags,
  GitBranch,
  Route,
  Variable,
  Database,
  Globe,
  MessageSquare,
  XCircle,
  AlertTriangle,
} from 'lucide-react'
import clsx from 'clsx'
import { WorkflowNode, NodeType, ValidationError } from '@/types/workflow'

// Icon mapping for node types
const NODE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  chat_trigger: Zap,
  webhook_trigger: Webhook,
  text_input: Type,
  choice_single: ListChecks,
  confirmation_input: HelpCircle,
  chat_response: Brain,
  orchestrator_llm: Brain,
  intent_classifier: Target,
  knowledge_base_query: Database,
  sql_query: Database,
  data_transform: Tags,
  cache_operation: Database,
  condition: GitBranch,
  switch_router: Route,
  loop: ListChecks,
  merge: GitBranch,
  api_call: Globe,
  email_sender: MessageSquare,
  human_review: HelpCircle,
  response_formatter: Type,
  error_handler: AlertTriangle,
  set_variable: Variable,
  end_node: XCircle,
}

interface BaseNodeData {
  workflowNode: WorkflowNode
  nodeType?: NodeType
  label: string
  isValid?: boolean
  validationErrors?: ValidationError[]
}

interface BaseNodeProps {
  data: BaseNodeData
  selected?: boolean
}

function BaseNodeComponent({ data, selected }: BaseNodeProps) {
  const { workflowNode, nodeType, validationErrors = [] } = data
  const hasErrors = validationErrors.length > 0
  const Icon = NODE_ICONS[workflowNode.nodeType] || Brain

  // Determine ports based on node type metadata
  const inputPorts = nodeType?.inputPorts || [{ name: 'input', type: 'any', description: 'Main input' }]
  const outputPorts = nodeType?.outputPorts || [{ name: 'output', type: 'any', description: 'Main output' }]
  const isEntryPoint = nodeType?.isEntryPoint
  const isTerminal = nodeType?.isTerminal

  const getPortColor = (type: string, name: string) => {
    if (name === 'true' || name === 'yes' || name === 'success') return 'bg-green-500'
    if (name === 'false' || name === 'no' || name === 'error') return 'bg-red-500'

    switch (type.toLowerCase()) {
      case 'string':
      case 'text':
        return 'bg-blue-500'
      case 'number':
      case 'integer':
        return 'bg-cyan-500'
      case 'boolean':
        return 'bg-emerald-500'
      case 'object':
      case 'json':
        return 'bg-amber-500'
      case 'array':
        return 'bg-indigo-500'
      default:
        return 'bg-slate-400'
    }
  }

  return (
    <div
      className={clsx(
        'relative w-[280px] rounded-lg shadow-md',
        'border-2 transition-all duration-150',
        selected
          ? 'border-primary-500 shadow-lg ring-2 ring-primary-200'
          : hasErrors
            ? 'border-red-400'
            : 'border-slate-200',
        !workflowNode.isEnabled && 'opacity-50'
      )}
      style={{
        backgroundColor: nodeType?.color ? `${nodeType.color}10` : '#f8fafc',
      }}
    >
      {/* Input handles (top) */}
      {!isEntryPoint &&
        inputPorts.map((port, index) => (
          <div
            key={`input-wrapper-${port.name}`}
            className="absolute group"
            style={{
              top: 0,
              left: inputPorts.length > 1
                ? `${((index + 1) / (inputPorts.length + 1)) * 100}%`
                : '50%',
            }}
          >
            <Handle
              type="target"
              position={Position.Top}
              id={port.name}
              className={clsx(
                'w-3 h-3 border-2 border-white -translate-x-1/2 -translate-y-1/2',
                hasErrors ? 'bg-red-400' : getPortColor(port.type, port.name)
              )}
              title={port.description || port.name}
            />
            {/* Label - Only show on hover */}
            <div className="absolute top-3 left-0 -translate-x-1/2 whitespace-nowrap bg-slate-800 text-white text-[10px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
              {port.name}
            </div>
          </div>
        ))}

      {/* Node Header */}
      <div
        className="flex items-center gap-2 px-3 py-2 border-b border-slate-100"
        style={{
          backgroundColor: nodeType?.color || '#64748b',
          borderRadius: '6px 6px 0 0',
        }}
      >
        <Icon className="w-4 h-4 text-white" />
        <span className="text-sm font-medium text-white truncate flex-1">
          {workflowNode.name}
        </span>
        {hasErrors && (
          <AlertTriangle className="w-4 h-4 text-white" />
        )}
      </div>

      {/* Node Body */}
      <div className="px-3 py-2 bg-white rounded-b-lg">
        {/* Node type label */}
        <div className="text-xs text-slate-500 mb-1">
          {nodeType?.displayName || workflowNode.nodeType}
        </div>

        {/* Quick config preview */}
        <div className="text-xs text-slate-600 line-clamp-2">
          {getConfigPreview(workflowNode)}
        </div>

        {/* Validation errors */}
        {hasErrors && (
          <div
            className="mt-2 text-xs text-red-600 line-clamp-2 cursor-help"
            title={validationErrors.map((e) => e.message).join('\n')}
          >
            {validationErrors[0].message}
            {validationErrors.length > 1 && ` (+${validationErrors.length - 1} more)`}
          </div>
        )}

        {/* Disabled indicator */}
        {!workflowNode.isEnabled && (
          <div className="mt-2 text-xs text-slate-500 italic">
            Disabled
          </div>
        )}
      </div>

      {/* Output handles (bottom) */}
      {!isTerminal &&
        outputPorts.map((port, index) => (
          <div
            key={`output-wrapper-${port.name}`}
            className="absolute group"
            style={{
              bottom: 0,
              left: outputPorts.length > 1
                ? `${((index + 1) / (outputPorts.length + 1)) * 100}%`
                : '50%',
            }}
          >
            <Handle
              type="source"
              position={Position.Bottom}
              id={port.name}
              className={clsx(
                'w-3 h-3 border-2 border-white -translate-x-1/2 translate-y-1/2',
                getPortColor(port.type, port.name)
              )}
              title={port.description || port.name}
            />
            {/* Label - Only show on hover */}
            <div className="absolute bottom-3 left-0 -translate-x-1/2 whitespace-nowrap bg-slate-800 text-white text-[10px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
              {port.name}
            </div>
          </div>
        ))}

      {/* Entry point indicator */}
      {isEntryPoint && (
        <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs text-slate-500 bg-white px-2 py-0.5 rounded shadow-sm">
          Start
        </div>
      )}

      {/* Terminal indicator */}
      {isTerminal && (
        <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-xs text-slate-500 bg-white px-2 py-0.5 rounded shadow-sm">
          End
        </div>
      )}
    </div>
  )
}

// Helper to get a preview of the node config
function getConfigPreview(node: WorkflowNode): string {
  const config = node.config || {}

  switch (node.nodeType) {
    case 'chat_response':
    case 'orchestrator_llm':
      return config.prompt_override
        ? `Custom prompt: "${truncate(config.prompt_override, 50)}"`
        : 'Using default AI behavior'

    case 'response_formatter':
      return config.template
        ? truncate(config.template, 60)
        : 'Formatting response'

    case 'text_input':
      return config.text
        ? truncate(config.text, 60)
        : 'Text input'

    case 'choice_single':
      return config.options?.length
        ? `${config.options.length} option(s)`
        : 'Multiple choice'

    case 'condition':
      return `${config.expression || ''} ${config.operator || ''}`.trim() || 'Condition'

    case 'switch_router':
      return config.cases?.length
        ? `${config.cases.length} case(s)`
        : 'Switch router'

    case 'set_variable':
      return config.variables
        ? `Setting ${Object.keys(config.variables).length} variable(s)`
        : 'Set variable'

    case 'sql_query':
      return config.query
        ? truncate(config.query, 60)
        : 'Database query'

    case 'api_call':
      return config.url
        ? `${config.method || 'GET'} ${truncate(config.url, 40)}`
        : 'API call'

    case 'end_node':
      return 'Terminal node'

    default:
      return ''
  }
}

function truncate(str: string, length: number): string {
  if (!str) return ''
  return str.length > length ? str.slice(0, length) + '...' : str
}

export const BaseNode = memo(BaseNodeComponent)
