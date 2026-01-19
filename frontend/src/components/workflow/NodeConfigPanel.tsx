import { useState, useEffect } from 'react'
import { X, Save, Trash2, AlertTriangle, ToggleLeft, ToggleRight, Maximize2 } from 'lucide-react'
import { useWorkflowStore } from '@/store/workflow'
import { NodeType, Connector } from '@/types/workflow'
import { PromptEditorModal } from './PromptEditorModal'
import DocumentMultiSelect from './fields/DocumentMultiSelect'
import clsx from 'clsx'

interface NodeConfigPanelProps {
  nodeId: string
  onClose: () => void
}

export function NodeConfigPanel({ nodeId, onClose }: NodeConfigPanelProps) {
  const {
    connectors,
    validationResult,
    getNodeById,
    getNodeType,
    updateNode,
    updateNodeConfig,
    deleteNodes,
  } = useWorkflowStore()

  const node = getNodeById(nodeId)
  const nodeTypeDef = node ? getNodeType(node.nodeType) : undefined

  const [localConfig, setLocalConfig] = useState<Record<string, any>>({})
  const [localName, setLocalName] = useState('')
  const [promptModal, setPromptModal] = useState<{ isOpen: boolean; field: string; title: string; value: string; placeholders: string[] }>({
    isOpen: false,
    field: '',
    title: '',
    value: '',
    placeholders: []
  })

  // Initialize local state when node changes
  useEffect(() => {
    if (node) {
      setLocalConfig(node.config || {})
      setLocalName(node.name)
    }
  }, [node?.id, node?.config, node?.name])

  if (!node || !nodeTypeDef) {
    return (
      <div className="w-80 bg-white border-l border-slate-200 p-4">
        <p className="text-slate-500">Node not found</p>
      </div>
    )
  }

  const nodeErrors = validationResult?.errors.filter((e) => e.nodeId === nodeId) || []

  const handleSave = () => {
    updateNode(nodeId, { name: localName })
    updateNodeConfig(nodeId, localConfig)
  }

  const handleDelete = () => {
    if (confirm('Are you sure you want to delete this node?')) {
      deleteNodes([nodeId])
      onClose()
    }
  }

  const handleToggleEnabled = () => {
    updateNode(nodeId, { isEnabled: !node.isEnabled })
  }

  const updateField = (field: string, value: any) => {
    setLocalConfig((prev) => ({ ...prev, [field]: value }))
  }

  const openPromptEditor = (field: string, title: string, value: string, description?: string) => {
    // Basic placeholder extraction from description
    const placeholders: string[] = []
    if (description) {
      const matches = description.match(/\{\{([^}]+)\}\}/g)
      if (matches) {
        matches.forEach(m => {
          const name = m.replace(/\{\{|\}\}/g, '')
          if (!placeholders.includes(name)) placeholders.push(name)
        })
      }
    }

    // Add defaults if it's the main system prompt and empty
    if (field === 'system_prompt' && placeholders.length === 0) {
      placeholders.push('schema_context', 'sql_dialect', 'current_date', 'chat_history')
    }

    setPromptModal({
      isOpen: true,
      field,
      title: `Edit ${title}`,
      value,
      placeholders
    })
  }

  return (
    <div className="w-96 bg-white border-l border-slate-200 flex flex-col h-full">
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ backgroundColor: nodeTypeDef.color }}
      >
        <div className="flex items-center gap-2 text-white">
          <span className="font-semibold">{nodeTypeDef.displayName}</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-white/20 transition-colors"
        >
          <X className="w-5 h-5 text-white" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Validation Errors */}
        {nodeErrors.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-md p-3">
            <div className="flex items-center gap-2 text-red-700 font-medium text-sm mb-1">
              <AlertTriangle className="w-4 h-4" />
              Validation Errors
            </div>
            <ul className="text-xs text-red-600 list-disc list-inside">
              {nodeErrors.map((err, idx) => (
                <li key={idx}>{err.message}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Node Name */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Node Name
          </label>
          <input
            type="text"
            value={localName}
            onChange={(e) => setLocalName(e.target.value)}
            className="input w-full"
          />
        </div>

        {/* Enable/Disable Toggle */}
        <div className="flex items-center justify-between py-2 border-y border-slate-100">
          <span className="text-sm text-slate-700">Enabled</span>
          <button
            onClick={handleToggleEnabled}
            className={clsx(
              'flex items-center gap-1 px-2 py-1 rounded-md text-sm',
              node.isEnabled
                ? 'bg-green-100 text-green-700'
                : 'bg-slate-100 text-slate-500'
            )}
          >
            {node.isEnabled ? (
              <>
                <ToggleRight className="w-4 h-4" />
                On
              </>
            ) : (
              <>
                <ToggleLeft className="w-4 h-4" />
                Off
              </>
            )}
          </button>
        </div>

        {/* Dynamic Config Fields */}
        <div className="space-y-4">
          <h4 className="text-sm font-semibold text-slate-700">Configuration</h4>

          {/* Render config fields based on schema */}
          {renderConfigFields(nodeTypeDef, localConfig, updateField, connectors, openPromptEditor)}
        </div>

        <PromptEditorModal
          isOpen={promptModal.isOpen}
          onClose={() => setPromptModal(prev => ({ ...prev, isOpen: false }))}
          onSave={(newValue) => updateField(promptModal.field, newValue)}
          title={promptModal.title}
          initialValue={promptModal.value}
          placeholders={promptModal.placeholders}
        />

        {/* Node Info */}
        <div className="pt-4 border-t border-slate-100">
          <p className="text-xs text-slate-500">{nodeTypeDef.description}</p>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-slate-200 p-4 flex items-center justify-between">
        <button
          onClick={handleDelete}
          className="flex items-center gap-1 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-md transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          Delete
        </button>

        <button
          onClick={handleSave}
          className="flex items-center gap-1 px-4 py-1.5 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors"
        >
          <Save className="w-4 h-4" />
          Apply
        </button>
      </div>
    </div>
  )
}

// Render config fields based on JSON schema
function renderConfigFields(
  nodeType: NodeType,
  config: Record<string, any>,
  updateField: (field: string, value: any) => void,
  _connectors: Connector[],
  openPromptEditor: (field: string, title: string, value: string, description?: string) => void
) {
  const schema = nodeType.configSchema
  if (!schema || !schema.properties) {
    return <p className="text-sm text-slate-500 italic">No configuration options</p>
  }

  const properties = schema.properties as Record<string, any>

  return Object.entries(properties).map(([key, prop]) => {
    const value = config[key] ?? prop.default ?? ''
    const label = prop.title || key.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())

    // Handle different field types
    if (prop.type === 'boolean') {
      return (
        <div key={key} className="flex items-center justify-between">
          <label className="text-sm text-slate-700">{label}</label>
          <button
            onClick={() => updateField(key, !value)}
            className={clsx(
              'px-2 py-1 rounded-md text-xs',
              value
                ? 'bg-primary-100 text-primary-700'
                : 'bg-slate-100 text-slate-500'
            )}
          >
            {value ? 'Yes' : 'No'}
          </button>
        </div>
      )
    }

    if (prop.type === 'string' && prop.enum) {
      return (
        <div key={key}>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            {label}
          </label>
          <select
            value={value}
            onChange={(e) => updateField(key, e.target.value)}
            className="input w-full"
          >
            <option value="">Select...</option>
            {prop.enum.map((opt: string) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {prop.description && (
            <p className="text-xs text-slate-500 mt-1">{prop.description}</p>
          )}
        </div>
      )
    }

    if (prop.type === 'string' && (key.includes('prompt') || key.includes('message') || key.includes('template') || key.includes('query') || key.includes('instructions'))) {
      return (
        <div key={key}>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-sm font-medium text-slate-700">
              {label}
            </label>
            <button
              onClick={() => openPromptEditor(key, label, value, prop.description)}
              className="p-1 text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded transition-all"
              title="Open full editor"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <textarea
            value={value}
            onChange={(e) => updateField(key, e.target.value)}
            className="input w-full min-h-[100px] font-mono text-sm"
            placeholder={prop.description}
          />
          {prop.description && (
            <p className="text-xs text-slate-500 mt-1">{prop.description}</p>
          )}
        </div>
      )
    }

    if (prop.type === 'number' || prop.type === 'integer') {
      return (
        <div key={key}>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            {label}
          </label>
          <input
            type="number"
            value={value}
            onChange={(e) => updateField(key, parseFloat(e.target.value) || 0)}
            min={prop.minimum}
            max={prop.maximum}
            step={prop.type === 'integer' ? 1 : 0.1}
            className="input w-full"
          />
          {prop.description && (
            <p className="text-xs text-slate-500 mt-1">{prop.description}</p>
          )}
        </div>
      )
    }

    // Check for custom x-component before generic array handling
    if (prop['x-component'] === 'document-multiselect') {
      return (
        <DocumentMultiSelect
          key={key}
          label={label}
          value={(value as string[]) || []}
          onChange={(ids) => updateField(key, ids)}
          description={prop.description}
        />
      )
    }

    if (prop.type === 'array') {
      // Simple array of strings
      const items = (value as string[]) || []
      return (
        <div key={key}>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            {label}
          </label>
          <div className="space-y-1">
            {items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-1">
                <input
                  type="text"
                  value={item}
                  onChange={(e) => {
                    const newItems = [...items]
                    newItems[idx] = e.target.value
                    updateField(key, newItems)
                  }}
                  className="input flex-1"
                />
                <button
                  onClick={() => {
                    const newItems = items.filter((_, i) => i !== idx)
                    updateField(key, newItems)
                  }}
                  className="p-1 text-red-500 hover:bg-red-50 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            <button
              onClick={() => updateField(key, [...items, ''])}
              className="text-xs text-primary-600 hover:text-primary-700"
            >
              + Add item
            </button>
          </div>
        </div>
      )
    }

    // Default string input
    return (
      <div key={key}>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          {label}
        </label>
        <input
          type="text"
          value={value}
          onChange={(e) => updateField(key, e.target.value)}
          className="input w-full"
          placeholder={prop.description}
        />
        {prop.description && (
          <p className="text-xs text-slate-500 mt-1">{prop.description}</p>
        )}
      </div>
    )
  })
}
