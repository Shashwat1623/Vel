import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  Panel,
  Connection,
  Edge,
  Node,
  OnConnect,
  OnNodesChange,
  OnEdgesChange,
  NodeChange,
  EdgeChange,
  BackgroundVariant,
  useReactFlow,
  ControlButton,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Maximize,
  Lock,
  Unlock,
  Minimize2,
  Loader2
} from 'lucide-react'

import { useWorkflowStore } from '@/store/workflow'
import { NodePalette } from './NodePalette'
import { WorkflowToolbar } from './WorkflowToolbar'
import { BaseNode } from './nodes/BaseNode'
import { ConditionalEdge } from './edges/ConditionalEdge'
import { BaseEdge } from './edges/BaseEdge'
import { WorkflowTestRunner } from './WorkflowTestRunner'
import { NodeConfigPanel } from './NodeConfigPanel'

// Custom node types mapping - use explicit type assertion for ReactFlow v12 compatibility
const nodeTypes = {
  // All nodes use BaseNode which renders based on node type
  chat_trigger: BaseNode,
  webhook_trigger: BaseNode,
  text_input: BaseNode,
  choice_single: BaseNode,
  confirmation_input: BaseNode,
  chat_response: BaseNode,
  ai_message: BaseNode,
  orchestrator_llm: BaseNode,
  intent_classifier: BaseNode,
  knowledge_base_query: BaseNode,
  sql_query: BaseNode,
  data_transform: BaseNode,
  cache_operation: BaseNode,
  condition: BaseNode,
  switch_router: BaseNode,
  loop: BaseNode,
  merge: BaseNode,
  api_call: BaseNode,
  email_sender: BaseNode,
  human_review: BaseNode,
  response_formatter: BaseNode,
  error_handler: BaseNode,
  set_variable: BaseNode,
  end_node: BaseNode,
  end_conversation: BaseNode,
  json_parser: BaseNode,
  // SQL Query Builder nodes
  db_connector: BaseNode,
  sql_generator: BaseNode,
  sql_validator: BaseNode,
  excel_exporter: BaseNode,
  query_history: BaseNode,
  // Fallback
  default: BaseNode,
} as const

// Custom edge types
const edgeTypes = {
  default: BaseEdge,
  conditional: ConditionalEdge,
} as const

interface WorkflowEditorProps {
  agentId: string
  workflowId: string
}

export function WorkflowEditor({ agentId, workflowId }: WorkflowEditorProps) {
  const reactFlowWrapper = useRef<HTMLDivElement>(null)
  const { screenToFlowPosition } = useReactFlow()

  const workflow = useWorkflowStore((s) => s.workflow)
  const workflowNodes = useWorkflowStore((s) => s.nodes)
  const workflowEdges = useWorkflowStore((s) => s.edges)
  const nodeTypeRegistry = useWorkflowStore((s) => s.nodeTypes)
  const selectedNodeIds = useWorkflowStore((s) => s.selectedNodeIds)
  const isDirty = useWorkflowStore((s) => s.isDirty)
  const isLoading = useWorkflowStore((s) => s.isLoading)
  const isLocked = useWorkflowStore((s) => s.isLocked)
  const currentAgentId = useWorkflowStore((s) => s.currentAgentId)

  const loadWorkflow = useWorkflowStore((s) => s.loadWorkflow)
  const loadNodeTypes = useWorkflowStore((s) => s.loadNodeTypes)
  const loadConnectors = useWorkflowStore((s) => s.loadConnectors)
  const addNode = useWorkflowStore((s) => s.addNode)
  const updateNodePosition = useWorkflowStore((s) => s.updateNodePosition)
  const addWorkflowEdge = useWorkflowStore((s) => s.addEdge)
  const deleteNodes = useWorkflowStore((s) => s.deleteNodes)
  const deleteEdges = useWorkflowStore((s) => s.deleteEdges)
  const selectNodes = useWorkflowStore((s) => s.selectNodes)
  const clearSelection = useWorkflowStore((s) => s.clearSelection)
  const openConfigPanel = useWorkflowStore((s) => s.openConfigPanel)
  const toggleLock = useWorkflowStore((s) => s.toggleLock)
  const selectEdges = useWorkflowStore((s) => s.selectEdges)
  const selectedEdgeIds = useWorkflowStore((s) => s.selectedEdgeIds)
  const configPanelNodeId = useWorkflowStore((s) => s.configPanelNodeId)

  const isSaving = useWorkflowStore((s) => s.isSaving)
  const showTestPanel = useWorkflowStore((s) => s.showTestPanel)
  const setShowTestPanel = useWorkflowStore((s) => s.setShowTestPanel)
  const validationResult = useWorkflowStore((s) => s.validationResult)

  // Convert workflow nodes to ReactFlow format
  const rfNodes: Node[] = useMemo(() => {
    return workflowNodes.map((node) => {
      const nodeTypeDef = nodeTypeRegistry.find((nt) => nt.nodeType === node.nodeType)
      const nodeErrors = validationResult?.errors.filter((e) => e.nodeKey === node.nodeKey) || []

      return {
        id: node.id,
        type: node.nodeType in nodeTypes ? node.nodeType : 'default',
        position: { x: node.positionX, y: node.positionY },
        data: {
          workflowNode: node,
          nodeType: nodeTypeDef,
          label: node.name,
          isValid: nodeErrors.length === 0,
          validationErrors: nodeErrors,
        },
        selected: selectedNodeIds.includes(node.id),
      }
    })
  }, [workflowNodes, nodeTypeRegistry, selectedNodeIds, validationResult])

  // Convert workflow edges to ReactFlow format
  const rfEdges: Edge[] = useMemo(() => {
    return workflowEdges.map((edge) => ({
      id: edge.id,
      source: edge.sourceNodeId,
      target: edge.targetNodeId,
      sourceHandle: edge.sourcePort,
      targetHandle: edge.targetPort,
      type: edge.condition ? 'conditional' : 'default',
      animated: false,
      data: {
        workflowEdge: edge,
        condition: edge.condition,
      },
      selected: selectedEdgeIds.includes(edge.id),
    }))
  }, [workflowEdges, selectedEdgeIds])

  const navigate = useNavigate()
  const location = useLocation()

  const isEmbedded = location.pathname.includes('/admin/agents/') && !location.pathname.includes('/workflows/')

  const handleFullScreen = useCallback(() => {
    if (workflow && currentAgentId) {
      if (isEmbedded) {
        // Switch to Zen Mode
        navigate(`/admin/agents/${currentAgentId}/workflows/${workflow.id}`)
      } else {
        // Exit Zen Mode back to Agent Detail Workflow Tab
        navigate(`/admin/agents/${currentAgentId}?tab=workflow&workflowId=${workflow.id}`)
      }
    }
  }, [workflow, currentAgentId, navigate, isEmbedded])

  // Load data on mount
  useEffect(() => {
    loadNodeTypes()
    loadConnectors(agentId)
    loadWorkflow(agentId, workflowId)
  }, [agentId, workflowId, loadNodeTypes, loadConnectors, loadWorkflow])


  // Update URL if workflow ID changes (e.g. from auto-drafting)
  useEffect(() => {
    if (workflow && workflow.id !== workflowId) {
      console.log('Workflow ID changed (auto-draft?), navigating:', { from: workflowId, to: workflow.id })

      // Update URL while staying on the same page/tab
      if (isEmbedded) {
        navigate(`/admin/agents/${agentId}?tab=workflow&workflowId=${workflow.id}`, { replace: true })
      } else {
        navigate(`/admin/agents/${agentId}/workflows/${workflow.id}`, { replace: true })
      }
    }
  }, [workflow, workflowId, agentId, navigate, isEmbedded])

  // Handle node position changes
  const onNodesChange: OnNodesChange = useCallback(
    (changes: NodeChange[]) => {
      changes.forEach((change) => {
        if (change.type === 'position' && change.position && change.id) {
          updateNodePosition(change.id, change.position.x, change.position.y)
        }
        if (change.type === 'select' && change.id) {
          if (change.selected) {
            selectNodes([...selectedNodeIds.filter((id) => id !== change.id), change.id])
          } else {
            selectNodes(selectedNodeIds.filter((id) => id !== change.id))
          }
        }
        if (change.type === 'remove' && change.id) {
          deleteNodes([change.id])
        }
      })
    },
    [selectedNodeIds, updateNodePosition, selectNodes, deleteNodes]
  )

  // Handle edge changes
  const onEdgesChange: OnEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      changes.forEach((change) => {
        if (change.type === 'remove' && change.id) {
          deleteEdges([change.id])
        }
        if (change.type === 'select' && change.id) {
          if (change.selected) {
            selectEdges([...selectedEdgeIds.filter((id) => id !== change.id), change.id])
          } else {
            selectEdges(selectedEdgeIds.filter((id) => id !== change.id))
          }
        }
      })
    },
    [deleteEdges, selectEdges, selectedEdgeIds]
  )

  // Handle new connections
  const onConnect: OnConnect = useCallback(
    (connection: Connection) => {
      if (connection.source && connection.target) {
        addWorkflowEdge(
          connection.source,
          connection.target,
          connection.sourceHandle || 'output',
          connection.targetHandle || 'input'
        )
      }
    },
    [addWorkflowEdge]
  )

  // Handle node click
  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      selectNodes([node.id])
      openConfigPanel(node.id)
    },
    [selectNodes, openConfigPanel]
  )

  // Handle node double click - open config panel
  const onNodeDoubleClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      openConfigPanel(node.id)
    },
    [openConfigPanel]
  )

  // Handle pane click - deselect all
  const onPaneClick = useCallback(() => {
    clearSelection()
  }, [clearSelection])

  // Handle drop from palette
  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()

      const nodeType = event.dataTransfer.getData('application/workflow-node')
      if (!nodeType || !workflow) {
        console.warn('Drop ignored: missing nodeType or workflow', { nodeType, workflow: !!workflow })
        return
      }

      // Use screenToFlowPosition to convert screen coordinates to flow coordinates
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      })

      console.log('Adding node from drop:', { nodeType, position })
      addNode(nodeType, position.x, position.y)
    },
    [addNode, screenToFlowPosition, workflow]
  )

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }, [])

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore if typing in an input
      const target = event.target as HTMLElement
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      ) {
        return
      }

      // Delete selected nodes/edges
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (selectedNodeIds.length > 0) {
          deleteNodes(selectedNodeIds)
        }
      }

      // Escape to deselect
      if (event.key === 'Escape') {
        clearSelection()
        openConfigPanel(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedNodeIds, deleteNodes, clearSelection, openConfigPanel])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
      </div>
    )
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-white relative">
      {/* Node Palette Sidebar */}
      <div className="flex-shrink-0 w-64 h-full border-r border-slate-200">
        <NodePalette />
      </div>

      {/* Main Editor Area */}
      <div
        ref={reactFlowWrapper}
        className="flex-1 relative bg-slate-50"
        onDrop={onDrop}
        onDragOver={onDragOver}
        style={{ width: '100%', height: '100%', minHeight: '600px' }}
      >
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onNodeDoubleClick={onNodeDoubleClick}
          onPaneClick={onPaneClick}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          snapToGrid
          snapGrid={[16, 16]}
          style={{ width: '100%', height: '100%' }}
          defaultEdgeOptions={{
            animated: false,
            style: { strokeWidth: 2 },
          }}
          connectionLineStyle={{ strokeWidth: 2 }}
          deleteKeyCode={isLocked ? null : ['Delete', 'Backspace']}
          multiSelectionKeyCode={isLocked ? null : ['Shift', 'Meta', 'Control']}
          nodesDraggable={!isLocked}
          nodesConnectable={!isLocked}
          elementsSelectable={true}
          fitView
        >
          <Background variant={BackgroundVariant.Lines} gap={20} size={1} color="#f1f5f9" />
          <Controls position="bottom-right" showFitView={false} showInteractive={false}>
            <ControlButton
              onClick={() => toggleLock()}
              title={isLocked ? 'Unlock Workflow' : 'Lock Workflow'}
              aria-label={isLocked ? 'unlock' : 'lock'}
            >
              {isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </ControlButton>

            <ControlButton
              onClick={handleFullScreen}
              title={isEmbedded ? 'Open in Full Screen (Zen Mode)' : 'Exit Full Screen'}
              aria-label={isEmbedded ? 'maximize' : 'minimize'}
            >
              {isEmbedded ? <Maximize className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
            </ControlButton>
          </Controls>
          {/* <MiniMap 
            position="bottom-left"
            nodeColor={(node: Node) => {
              const nodeTypeDef = nodeTypeRegistry.find((nt) => nt.nodeType === node.type)
              return nodeTypeDef?.color || '#64748b'
            }}
            maskColor="rgba(0, 0, 0, 0.1)"
          /> */}

          {/* Top Toolbar Panel */}
          <Panel position="top-center">
            <WorkflowToolbar />
          </Panel>

          {/* Status indicators */}
          <Panel position="top-right">
            <div className="flex flex-col gap-2 items-end">
              {isSaving && (
                <div className="bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded-md shadow-sm border border-blue-200 flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Saving workflow...
                </div>
              )}
              {isDirty && !isSaving && (
                <div className="bg-yellow-50 text-yellow-800 text-xs px-2 py-1 rounded-md shadow-sm border border-yellow-200">
                  Unsaved changes
                </div>
              )}
              {!isDirty && !isSaving && (
                <div className="bg-green-50 text-green-700 text-xs px-2 py-1 rounded-md shadow-sm border border-green-200">
                  All changes saved
                </div>
              )}
            </div>
          </Panel>
        </ReactFlow>
      </div>

      {/* Right Panel - Node Configuration */}
      {configPanelNodeId && !showTestPanel && (
        <div className="w-96 border-l border-slate-200 shrink-0 bg-white z-10 shadow-xl overflow-y-auto">
          <NodeConfigPanel
            nodeId={configPanelNodeId}
            onClose={() => openConfigPanel(null)}
          />
        </div>
      )}

      {/* Right Panel - Test Runner */}
      {showTestPanel && (
        <div className="w-96 border-l border-slate-200 shrink-0 bg-white z-10 shadow-xl">
          <WorkflowTestRunner
            agentId={agentId}
            workflowId={workflowId}
            onClose={() => setShowTestPanel(false)}
          />
        </div>
      )}
    </div>
  )
}
