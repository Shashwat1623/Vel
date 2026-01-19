import { useState } from 'react'
import { ChevronDown, ChevronRight, Search, GripVertical } from 'lucide-react'
import { useWorkflowStore } from '@/store/workflow'
import { NodeType } from '@/types/workflow'
import clsx from 'clsx'

// Category display names and icons
const CATEGORY_INFO: Record<string, { name: string; icon: string }> = {
  trigger: { name: 'Triggers', icon: 'zap' },
  input: { name: 'User Input', icon: 'text-cursor-input' },
  ai_llm: { name: 'AI / LLM', icon: 'brain' },
  logic: { name: 'Logic', icon: 'git-branch' },
  data: { name: 'Data', icon: 'database' },
  integration: { name: 'Integration', icon: 'plug' },
  document: { name: 'Document', icon: 'file-text' },
  communication: { name: 'Communication', icon: 'message-square' },
  human_handoff: { name: 'Human Handoff', icon: 'user-check' },
  training: { name: 'Training', icon: 'graduation-cap' },
  analytics: { name: 'Analytics', icon: 'bar-chart' },
  security: { name: 'Security', icon: 'shield' },
  utility: { name: 'Utility', icon: 'tool' },
}

interface NodePaletteItemProps {
  nodeType: NodeType
}

function NodePaletteItem({ nodeType }: NodePaletteItemProps) {
  const onDragStart = (event: React.DragEvent) => {
    event.dataTransfer.setData('application/workflow-node', nodeType.nodeType)
    event.dataTransfer.effectAllowed = 'move'
  }

  return (
    <div
      draggable
      onDragStart={onDragStart}
      className={clsx(
        'flex items-center gap-2 p-2 rounded-md cursor-grab',
        'bg-white border border-slate-200',
        'hover:border-slate-300 hover:shadow-sm',
        'active:cursor-grabbing',
        'transition-all duration-150'
      )}
    >
      <GripVertical className="w-3 h-3 text-slate-400" />
      <div
        className="w-3 h-3 rounded-sm flex-shrink-0"
        style={{ backgroundColor: nodeType.color }}
      />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-slate-700 truncate">
          {nodeType.displayName}
        </div>
      </div>
    </div>
  )
}

interface CategorySectionProps {
  category: string
  nodeTypes: NodeType[]
  isExpanded: boolean
  onToggle: () => void
}

function CategorySection({ category, nodeTypes, isExpanded, onToggle }: CategorySectionProps) {
  const info = CATEGORY_INFO[category] || { name: category, icon: 'box' }

  return (
    <div className="border-b border-slate-100 last:border-b-0">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-2 p-3 hover:bg-slate-50 transition-colors"
      >
        {isExpanded ? (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-400" />
        )}
        <span className="text-sm font-semibold text-slate-600">{info.name}</span>
        <span className="text-xs text-slate-400 ml-auto">{nodeTypes.length}</span>
      </button>

      {isExpanded && (
        <div className="px-3 pb-3 space-y-1.5">
          {nodeTypes.map((nodeType) => (
            <NodePaletteItem key={nodeType.nodeType} nodeType={nodeType} />
          ))}
        </div>
      )}
    </div>
  )
}

export function NodePalette() {
  const { nodeTypesByCategory, nodeTypesLoaded } = useWorkflowStore()
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(['trigger', 'ai_llm', 'logic'])
  )

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories)
    if (newExpanded.has(category)) {
      newExpanded.delete(category)
    } else {
      newExpanded.add(category)
    }
    setExpandedCategories(newExpanded)
  }

  // Filter nodes by search query
  const filteredCategories = nodeTypesByCategory
    .map((cat) => ({
      ...cat,
      nodeTypes: cat.nodeTypes.filter(
        (nt) =>
          nt.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          nt.description?.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    }))
    .filter((cat) => cat.nodeTypes.length > 0)

  if (!nodeTypesLoaded) {
    return (
      <div className="w-64 bg-slate-50 border-r border-slate-200 p-4">
        <div className="animate-pulse space-y-3">
          <div className="h-8 bg-slate-200 rounded" />
          <div className="h-6 bg-slate-200 rounded w-3/4" />
          <div className="h-6 bg-slate-200 rounded w-1/2" />
        </div>
      </div>
    )
  }

  return (
    <div className="w-64 bg-slate-50 border-r border-slate-200 flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-slate-200">
        <h3 className="text-sm font-semibold text-slate-700 mb-2">Node Types</h3>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search nodes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* Node List */}
      <div className="flex-1 overflow-y-auto">
        {searchQuery ? (
          // Show flat list when searching
          <div className="p-3 space-y-1.5">
            {filteredCategories.flatMap((cat) =>
              cat.nodeTypes.map((nodeType) => (
                <NodePaletteItem key={nodeType.nodeType} nodeType={nodeType} />
              ))
            )}
            {filteredCategories.length === 0 && (
              <p className="text-sm text-slate-500 text-center py-4">
                No nodes found
              </p>
            )}
          </div>
        ) : (
          // Show categorized list
          filteredCategories.map((cat) => (
            <CategorySection
              key={cat.category}
              category={cat.category}
              nodeTypes={cat.nodeTypes}
              isExpanded={expandedCategories.has(cat.category)}
              onToggle={() => toggleCategory(cat.category)}
            />
          ))
        )}
      </div>

      {/* Footer hint */}
      <div className="p-3 border-t border-slate-200 bg-white">
        <p className="text-xs text-slate-500 text-center">
          Drag nodes to the canvas to add them
        </p>
      </div>
    </div>
  )
}
