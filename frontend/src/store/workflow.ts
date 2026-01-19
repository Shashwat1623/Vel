import { create } from 'zustand'
import { workflowsApi, nodeTypesApi, connectorsApi } from '@/services/api'
import type {
  Workflow,
  WorkflowNode,
  WorkflowEdge,
  NodeType,
  NodeTypesByCategory,
  Connector,
  ValidationResult,
  ValidationError,
  ReactFlowNode,
  ReactFlowEdge,
} from '@/types/workflow'

const NODE_TYPE_MAP: Record<string, string> = {
  chat_response: 'ai_message',
  end_node: 'end_conversation',
}

function normalizeNodeType(type: string): string {
  return NODE_TYPE_MAP[type] || type
}

interface WorkflowState {
  // Current workflow data
  currentAgentId: string | null
  workflow: Workflow | null
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]

  // Node types registry
  nodeTypes: NodeType[]
  nodeTypesByCategory: NodeTypesByCategory[]
  nodeTypesLoaded: boolean

  // Connectors
  connectors: Connector[]

  // Graph editor state
  selectedNodeIds: string[]
  selectedEdgeIds: string[]
  hoveredNodeId: string | null

  // UI state
  isDirty: boolean
  isSaving: boolean
  lastChange: number
  isLoading: boolean
  isValidating: boolean
  validationResult: ValidationResult | null
  configPanelNodeId: string | null
  error: string | null
  isLocked: boolean
  showTestPanel: boolean

  // Clipboard
  clipboard: {
    nodes: WorkflowNode[]
    edges: WorkflowEdge[]
  } | null

  // Undo/Redo stacks
  undoStack: Array<{ nodes: WorkflowNode[]; edges: WorkflowEdge[] }>
  redoStack: Array<{ nodes: WorkflowNode[]; edges: WorkflowEdge[] }>

  // Actions
  setCurrentAgentId: (agentId: string) => void
  toggleLock: () => void
  loadNodeTypes: (forceReload?: boolean) => Promise<void>
  loadWorkflow: (agentId: string, workflowId: string) => Promise<void>
  loadConnectors: (agentId: string) => Promise<void>
  createWorkflow: (agentId: string, name: string, description?: string) => Promise<Workflow>
  updateWorkflowMeta: (name?: string, description?: string) => Promise<void>
  deleteWorkflow: () => Promise<void>

  // Graph operations
  addNode: (nodeType: string, positionX: number, positionY: number, name?: string) => void
  updateNode: (nodeId: string, updates: Partial<WorkflowNode>) => void
  deleteNodes: (nodeIds: string[]) => void
  addEdge: (sourceNodeId: string, targetNodeId: string, sourcePort?: string, targetPort?: string, condition?: string) => void
  deleteEdges: (edgeIds: string[]) => void
  updateNodePosition: (nodeId: string, positionX: number, positionY: number) => void
  updateNodeConfig: (nodeId: string, config: Record<string, any>) => void

  // Selection
  selectNodes: (nodeIds: string[]) => void
  selectEdges: (edgeIds: string[]) => void
  clearSelection: () => void
  setHoveredNode: (nodeId: string | null) => void
  openConfigPanel: (nodeId: string | null) => void
  setShowTestPanel: (show: boolean) => void

  // Save/Validate
  saveGraph: () => Promise<void>
  validateWorkflow: () => Promise<ValidationResult>

  // Workflow status
  publishWorkflow: () => Promise<void>
  unpublishWorkflow: () => Promise<void>
  archiveWorkflow: () => Promise<void>
  duplicateWorkflow: (newName?: string) => Promise<Workflow>

  // Clipboard operations
  copySelection: () => void
  pasteClipboard: (offsetX?: number, offsetY?: number) => void
  cutSelection: () => void

  // Undo/Redo
  undo: () => void
  redo: () => void
  saveSnapshot: () => void

  // Helpers
  getNodeById: (nodeId: string) => WorkflowNode | undefined
  getNodeType: (nodeType: string) => NodeType | undefined
  getReactFlowNodes: () => ReactFlowNode[]
  getReactFlowEdges: () => ReactFlowEdge[]
  getNodeValidationErrors: (nodeId: string) => ValidationError[]

  // Reset
  reset: () => void
  clearError: () => void
}

const initialState = {
  currentAgentId: null,
  workflow: null,
  nodes: [],
  edges: [],
  nodeTypes: [],
  nodeTypesByCategory: [],
  nodeTypesLoaded: false,
  connectors: [],
  selectedNodeIds: [],
  selectedEdgeIds: [],
  hoveredNodeId: null,
  isDirty: false,
  isSaving: false,
  lastChange: 0,
  isLoading: false,
  isValidating: false,
  validationResult: null,
  configPanelNodeId: null,
  error: null,
  isLocked: false,
  clipboard: null,
  undoStack: [],
  redoStack: [],
  showTestPanel: false,
}

export const useWorkflowStore = create<WorkflowState>((set, get) => ({
  ...initialState,

  setCurrentAgentId: (agentId) => set({ currentAgentId: agentId }),

  toggleLock: () => set((state) => ({ isLocked: !state.isLocked })),

  loadNodeTypes: async (forceReload = false) => {
    if (get().nodeTypesLoaded && !forceReload) return

    try {
      const [allTypesRes, byCategoryRes] = await Promise.all([
        nodeTypesApi.list(),
        nodeTypesApi.getByCategory(),
      ])

      set({
        nodeTypes: allTypesRes.data,
        nodeTypesByCategory: byCategoryRes.data,
        nodeTypesLoaded: true,
      })
    } catch (error: any) {
      set({ error: error.response?.data?.message || 'Failed to load node types' })
    }
  },

  loadWorkflow: async (agentId, workflowId) => {
    // Avoid redundant loads if already loading or if same workflow already loaded
    const { workflow, isLoading } = get()
    if (isLoading && workflow?.id === workflowId) return
    if (workflow?.id === workflowId && !get().isDirty) {
      // If already loaded and not dirty, we might still want to refresh, 
      // but for preventing loops, we should be careful.
      // Let's at least check if we are currently loading.
    }

    set({ isLoading: true, error: null })

    try {
      // Force reload node types to ensure we have the latest registry
      await get().loadNodeTypes(true)

      const [workflowRes, graphRes] = await Promise.all([
        workflowsApi.get(agentId, workflowId),
        workflowsApi.getGraph(agentId, workflowId),
      ])

      set({
        currentAgentId: agentId,
        workflow: workflowRes.data,
        nodes: (graphRes.data.nodes || []).map((node: any) => ({
          ...node,
          nodeType: normalizeNodeType(node.nodeType),
        })),
        edges: graphRes.data.edges || [],
        isLoading: false,
        isDirty: false,
        validationResult: null,
        undoStack: [],
        redoStack: [],
      })
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.response?.data?.message || 'Failed to load workflow',
      })
    }
  },

  loadConnectors: async (agentId) => {
    // Avoid redundant loads
    if (get().connectors.length > 0 && get().currentAgentId === agentId) return

    try {
      const response = await connectorsApi.list(agentId)
      set({ connectors: response.data })
    } catch (error: any) {
      console.error('Failed to load connectors:', error)
    }
  },

  createWorkflow: async (agentId, name, description) => {
    set({ isLoading: true, error: null })

    try {
      const response = await workflowsApi.create(agentId, { name, description })
      const workflow = response.data

      set({
        currentAgentId: agentId,
        workflow,
        nodes: [],
        edges: [],
        isLoading: false,
        isDirty: false,
      })

      return workflow
    } catch (error: any) {
      set({
        isLoading: false,
        error: error.response?.data?.message || 'Failed to create workflow',
      })
      throw error
    }
  },

  updateWorkflowMeta: async (name, description) => {
    const { workflow, currentAgentId } = get()
    if (!workflow || !currentAgentId) return

    try {
      const response = await workflowsApi.update(currentAgentId, workflow.id, { name, description })
      set({ workflow: response.data })
    } catch (error: any) {
      set({ error: error.response?.data?.message || 'Failed to update workflow' })
    }
  },

  deleteWorkflow: async () => {
    const { workflow, currentAgentId } = get()
    if (!workflow || !currentAgentId) return

    try {
      await workflowsApi.delete(currentAgentId, workflow.id)
      set({
        workflow: null,
        nodes: [],
        edges: [],
        isDirty: false,
      })
    } catch (error: any) {
      set({ error: error.response?.data?.message || 'Failed to delete workflow' })
      throw error
    }
  },

  // Graph operations
  addNode: (nodeType, positionX, positionY, name) => {
    const normalizedType = normalizeNodeType(nodeType)
    const { nodes, nodeTypes, workflow } = get()
    const nodeTypeDef = nodeTypes.find((nt) => nt.nodeType === normalizedType)

    if (!nodeTypeDef || !workflow) return

    get().saveSnapshot()

    const nodeId = crypto.randomUUID()
    const nodeKey = `${nodeType}_${Date.now()}`

    const newNode: WorkflowNode = {
      id: nodeId,
      workflowId: workflow.id,
      nodeKey,
      nodeType: normalizedType,
      name: name || nodeTypeDef.displayName,
      config: {},
      positionX,
      positionY,
      isEnabled: true,
      connectorId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    set({
      nodes: [...nodes, newNode],
      isDirty: true,
      lastChange: Date.now(),
      redoStack: [],
    })
  },

  updateNode: (nodeId, updates) => {
    get().saveSnapshot()

    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId ? { ...node, ...updates, updatedAt: new Date().toISOString() } : node
      ),
      isDirty: true,
      lastChange: Date.now(),
      redoStack: [],
    }))
  },

  deleteNodes: (nodeIds) => {
    get().saveSnapshot()

    set((state) => ({
      nodes: state.nodes.filter((node) => !nodeIds.includes(node.id)),
      edges: state.edges.filter(
        (edge) => !nodeIds.includes(edge.sourceNodeId) && !nodeIds.includes(edge.targetNodeId)
      ),
      selectedNodeIds: state.selectedNodeIds.filter((id) => !nodeIds.includes(id)),
      configPanelNodeId: nodeIds.includes(state.configPanelNodeId || '') ? null : state.configPanelNodeId,
      isDirty: true,
      lastChange: Date.now(),
      redoStack: [],
    }))
  },

  addEdge: (sourceNodeId, targetNodeId, sourcePort = 'output', targetPort = 'input', condition) => {
    const { edges, workflow } = get()

    if (!workflow) return

    // Check for duplicate edge
    const exists = edges.some(
      (e) =>
        e.sourceNodeId === sourceNodeId &&
        e.targetNodeId === targetNodeId &&
        e.sourcePort === sourcePort &&
        e.targetPort === targetPort
    )

    if (exists) return

    get().saveSnapshot()

    const newEdge: WorkflowEdge = {
      id: crypto.randomUUID(),
      workflowId: workflow.id,
      sourceNodeId,
      targetNodeId,
      sourcePort,
      targetPort,
      condition: condition || null,
      priority: 0,
      createdAt: new Date().toISOString(),
    }

    set({
      edges: [...edges, newEdge],
      isDirty: true,
      lastChange: Date.now(),
      redoStack: [],
    })
  },

  deleteEdges: (edgeIds) => {
    get().saveSnapshot()

    set((state) => ({
      edges: state.edges.filter((edge) => !edgeIds.includes(edge.id)),
      selectedEdgeIds: state.selectedEdgeIds.filter((id) => !edgeIds.includes(id)),
      isDirty: true,
      lastChange: Date.now(),
      redoStack: [],
    }))
  },

  updateNodePosition: (nodeId, positionX, positionY) => {
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId ? { ...node, positionX, positionY } : node
      ),
      isDirty: true,
      lastChange: Date.now(),
    }))
  },

  updateNodeConfig: (nodeId, config) => {
    get().saveSnapshot()

    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId ? { ...node, config, updatedAt: new Date().toISOString() } : node
      ),
      isDirty: true,
      lastChange: Date.now(),
      redoStack: [],
    }))
  },

  // Selection
  selectNodes: (nodeIds) => set({ selectedNodeIds: nodeIds, selectedEdgeIds: [] }),
  selectEdges: (edgeIds) => set({ selectedEdgeIds: edgeIds, selectedNodeIds: [] }),
  clearSelection: () => set({ selectedNodeIds: [], selectedEdgeIds: [] }),
  setHoveredNode: (nodeId) => set({ hoveredNodeId: nodeId }),
  openConfigPanel: (nodeId) => set({ configPanelNodeId: nodeId }),
  setShowTestPanel: (show) => set({ showTestPanel: show }),

  // Save/Validate
  saveGraph: async () => {
    const { workflow, currentAgentId, nodes, edges, selectedNodeIds, configPanelNodeId } = get()
    if (!workflow || !currentAgentId) return

    set({ isSaving: true, error: null })

    try {
      // Build save payload
      const nodePayload = nodes.map((node) => ({
        id: node.id,
        nodeType: node.nodeType,
        nodeKey: node.nodeKey,
        displayName: node.name,
        config: node.config,
        positionX: node.positionX,
        positionY: node.positionY,
        isEnabled: node.isEnabled,
        connectorId: node.connectorId,
      }))

      // Create a map for quick node lookup by ID
      const nodeMap = new Map(nodes.map(n => [n.id, n]))

      const edgePayload = edges.map((edge) => {
        const sourceNode = nodeMap.get(edge.sourceNodeId)
        const targetNode = nodeMap.get(edge.targetNodeId)

        return {
          id: edge.id,
          sourceNodeId: edge.sourceNodeId,
          sourceNodeKey: sourceNode?.nodeKey, // Add this
          targetNodeId: edge.targetNodeId,
          targetNodeKey: targetNode?.nodeKey, // Add this
          sourcePort: edge.sourcePort,
          targetPort: edge.targetPort,
          condition: edge.condition || undefined,
          priority: edge.priority,
        }
      })

      // Auto-detect entry node (first trigger node)
      const entryNode = nodes.find(n =>
        n.nodeType === 'chat_trigger' || n.nodeType === 'webhook_trigger'
      )

      const response = await workflowsApi.saveGraph(currentAgentId, workflow.id, {
        nodes: nodePayload,
        edges: edgePayload,
        entryNodeKey: entryNode?.nodeKey,
      })

      const updatedWorkflow = response.data

      // CRITICAL: Preserve UI state during update
      // Only update the workflow data and node/edge IDs, keep selections and UI state intact
      set({
        workflow: updatedWorkflow,
        nodes: updatedWorkflow.nodes || [],
        edges: updatedWorkflow.edges || [],
        isSaving: false,
        isDirty: false,
        // PRESERVE these UI states:
        selectedNodeIds, // Keep current selection
        configPanelNodeId, // Keep config panel open
      })
    } catch (error: any) {
      set({
        isSaving: false,
        error: error.response?.data?.message || 'Failed to save workflow',
      })
      throw error
    }
  },

  validateWorkflow: async () => {
    const { workflow, currentAgentId } = get()
    if (!workflow || !currentAgentId) {
      return { valid: false, errors: [{ code: 'NO_WORKFLOW', message: 'No workflow loaded' }], warnings: [] }
    }

    set({ isValidating: true })

    try {
      const response = await workflowsApi.validate(currentAgentId, workflow.id)
      const result = response.data

      set({
        isValidating: false,
        validationResult: result,
      })

      return result
    } catch (error: any) {
      const result: ValidationResult = {
        valid: false,
        errors: [{ code: 'VALIDATION_ERROR', message: error.response?.data?.message || 'Validation failed' }],
        warnings: [],
      }

      set({
        isValidating: false,
        validationResult: result,
      })

      return result
    }
  },

  // Workflow status
  publishWorkflow: async () => {
    const { workflow, currentAgentId } = get()
    if (!workflow || !currentAgentId) return

    try {
      const response = await workflowsApi.publish(currentAgentId, workflow.id)
      set({ workflow: response.data })
    } catch (error: any) {
      set({ error: error.response?.data?.message || 'Failed to publish workflow' })
      throw error
    }
  },

  unpublishWorkflow: async () => {
    const { workflow, currentAgentId } = get()
    if (!workflow || !currentAgentId) return

    try {
      const response = await workflowsApi.unpublish(currentAgentId, workflow.id)
      set({ workflow: response.data })
    } catch (error: any) {
      set({ error: error.response?.data?.message || 'Failed to unpublish workflow' })
      throw error
    }
  },

  archiveWorkflow: async () => {
    const { workflow, currentAgentId } = get()
    if (!workflow || !currentAgentId) return

    try {
      const response = await workflowsApi.archive(currentAgentId, workflow.id)
      set({ workflow: response.data })
    } catch (error: any) {
      set({ error: error.response?.data?.message || 'Failed to archive workflow' })
      throw error
    }
  },

  duplicateWorkflow: async (newName) => {
    const { workflow, currentAgentId } = get()
    if (!workflow || !currentAgentId) throw new Error('No workflow loaded')

    try {
      const response = await workflowsApi.duplicate(currentAgentId, workflow.id, newName)
      return response.data
    } catch (error: any) {
      set({ error: error.response?.data?.message || 'Failed to duplicate workflow' })
      throw error
    }
  },

  // Clipboard operations
  copySelection: () => {
    const { selectedNodeIds, nodes, edges } = get()
    if (selectedNodeIds.length === 0) return

    const selectedNodes = nodes.filter((n) => selectedNodeIds.includes(n.id))
    const selectedEdges = edges.filter(
      (e) => selectedNodeIds.includes(e.sourceNodeId) && selectedNodeIds.includes(e.targetNodeId)
    )

    set({
      clipboard: {
        nodes: selectedNodes,
        edges: selectedEdges,
      },
    })
  },

  pasteClipboard: (offsetX = 50, offsetY = 50) => {
    const { clipboard, workflow } = get()
    if (!clipboard || !workflow) return

    get().saveSnapshot()

    // Create ID mapping for pasted nodes
    const idMap = new Map<string, string>()
    const newNodes: WorkflowNode[] = clipboard.nodes.map((node) => {
      const newId = crypto.randomUUID()
      const newNodeKey = `${node.nodeType}_${Date.now()}`
      idMap.set(node.id, newId)

      return {
        ...node,
        id: newId,
        nodeKey: newNodeKey,
        workflowId: workflow.id,
        positionX: node.positionX + offsetX,
        positionY: node.positionY + offsetY,
        name: `${node.name} (copy)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    })

    const newEdges: WorkflowEdge[] = clipboard.edges.map((edge) => ({
      ...edge,
      id: crypto.randomUUID(),
      workflowId: workflow.id,
      sourceNodeId: idMap.get(edge.sourceNodeId) || edge.sourceNodeId,
      targetNodeId: idMap.get(edge.targetNodeId) || edge.targetNodeId,
      createdAt: new Date().toISOString(),
    }))

    set((state) => ({
      nodes: [...state.nodes, ...newNodes],
      edges: [...state.edges, ...newEdges],
      selectedNodeIds: newNodes.map((n) => n.id),
      isDirty: true,
      redoStack: [],
    }))
  },

  cutSelection: () => {
    const { selectedNodeIds } = get()
    get().copySelection()
    get().deleteNodes(selectedNodeIds)
  },

  // Undo/Redo
  undo: () => {
    const { undoStack, nodes, edges } = get()
    if (undoStack.length === 0) return

    const previousState = undoStack[undoStack.length - 1]

    set((state) => ({
      undoStack: state.undoStack.slice(0, -1),
      redoStack: [...state.redoStack, { nodes, edges }],
      nodes: previousState.nodes,
      edges: previousState.edges,
      isDirty: true,
    }))
  },

  redo: () => {
    const { redoStack, nodes, edges } = get()
    if (redoStack.length === 0) return

    const nextState = redoStack[redoStack.length - 1]

    set((state) => ({
      redoStack: state.redoStack.slice(0, -1),
      undoStack: [...state.undoStack, { nodes, edges }],
      nodes: nextState.nodes,
      edges: nextState.edges,
      isDirty: true,
    }))
  },

  saveSnapshot: () => {
    const { nodes, edges, undoStack } = get()

    // Limit undo stack to 50 items
    const newStack = [...undoStack, { nodes: [...nodes], edges: [...edges] }].slice(-50)

    set({ undoStack: newStack })
  },

  // Helpers
  getNodeById: (nodeId) => get().nodes.find((n) => n.id === nodeId),

  getNodeType: (nodeType) => get().nodeTypes.find((nt) => nt.nodeType === nodeType),

  getReactFlowNodes: () => {
    const { nodes, nodeTypes, validationResult } = get()

    return nodes.map((node) => {
      const nodeType = nodeTypes.find((nt) => nt.nodeType === node.nodeType)
      const nodeErrors = validationResult?.errors.filter((e) => e.nodeId === node.id) || []

      return {
        id: node.id,
        type: node.nodeType,
        position: { x: node.positionX, y: node.positionY },
        data: {
          workflowNode: node,
          nodeType: nodeType!,
          isSelected: get().selectedNodeIds.includes(node.id),
          isValid: nodeErrors.length === 0,
          validationErrors: nodeErrors,
        },
      }
    })
  },

  getReactFlowEdges: () => {
    const { edges } = get()

    return edges.map((edge) => ({
      id: edge.id,
      source: edge.sourceNodeId,
      target: edge.targetNodeId,
      sourceHandle: edge.sourcePort,
      targetHandle: edge.targetPort,
      type: edge.condition ? 'conditional' : 'default',
      animated: false,
      data: {
        workflowEdge: edge,
        condition: edge.condition || undefined,
      },
    }))
  },

  getNodeValidationErrors: (nodeId) => {
    const { validationResult } = get()
    return validationResult?.errors.filter((e) => e.nodeId === nodeId) || []
  },

  // Reset
  reset: () => set(initialState),

  clearError: () => set({ error: null }),
}))
