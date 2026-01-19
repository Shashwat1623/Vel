import { useState, useEffect, Fragment } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ReactFlowProvider } from '@xyflow/react'
import {
  Plus,
  Loader2,
  GitBranch,
  MoreVertical,
  Pencil,
  Trash2,
  Copy,
  Archive,
  ArrowLeft,
  Settings,
} from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import clsx from 'clsx'
import { Menu, Transition } from '@headlessui/react'

import { workflowsApi } from '@/services/api'
import { Workflow, WorkflowStatus } from '@/types/workflow'
import { useWorkflowStore } from '@/store/workflow'
import { WorkflowEditor } from './WorkflowEditor'

interface WorkflowTabProps {
  agentId: string
  initialWorkflowId?: string
}

export function WorkflowTab({ agentId, initialWorkflowId }: WorkflowTabProps) {
  const queryClient = useQueryClient()
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(initialWorkflowId || null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newWorkflowName, setNewWorkflowName] = useState('')
  const [newWorkflowDescription, setNewWorkflowDescription] = useState('')
  const { workflow, reset, setShowTestPanel } = useWorkflowStore()

  // Handle initial workflow selection from props
  useEffect(() => {
    if (initialWorkflowId) {
      setSelectedWorkflowId(initialWorkflowId)
    }
  }, [initialWorkflowId])

  // Reset store when leaving editor view
  useEffect(() => {
    if (!selectedWorkflowId) {
      reset()
    }
  }, [selectedWorkflowId, reset])

  // Fetch workflows
  const { data: workflowsData, isLoading } = useQuery({
    queryKey: ['workflows', agentId],
    queryFn: () => workflowsApi.list(agentId),
    enabled: !!agentId && !selectedWorkflowId,
  })

  // API returns { data: workflows[], total, page, limit } wrapped in axios response
  const workflows = workflowsData?.data?.data || []

  // Create workflow mutation
  const createMutation = useMutation({
    mutationFn: (data: { name: string; description?: string }) =>
      workflowsApi.create(agentId, data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['workflows', agentId] })
      toast.success('Workflow created')
      setShowCreateModal(false)
      setNewWorkflowName('')
      setNewWorkflowDescription('')
      // Open the new workflow in editor
      setSelectedWorkflowId(response.data.id)
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create workflow')
    },
  })

  // Delete workflow mutation
  const deleteMutation = useMutation({
    mutationFn: (workflowId: string) => workflowsApi.delete(agentId, workflowId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows', agentId] })
      toast.success('Workflow deleted')
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete workflow')
    },
  })

  // Archive workflow mutation
  const archiveMutation = useMutation({
    mutationFn: (workflowId: string) => workflowsApi.archive(agentId, workflowId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows', agentId] })
      toast.success('Workflow archived')
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to archive workflow')
    },
  })

  // Duplicate workflow mutation
  const duplicateMutation = useMutation({
    mutationFn: (workflowId: string) => workflowsApi.duplicate(agentId, workflowId),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['workflows', agentId] })
      toast.success('Workflow duplicated')
      setSelectedWorkflowId(response.data.id)
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to duplicate workflow')
    },
  })

  const handleCreate = () => {
    if (!newWorkflowName.trim()) {
      toast.error('Please enter a workflow name')
      return
    }
    createMutation.mutate({
      name: newWorkflowName.trim(),
      description: newWorkflowDescription.trim() || undefined,
    })
  }

  const handleDelete = (workflowItem: Workflow, e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm(`Are you sure you want to delete "${workflowItem.name}"?`)) {
      deleteMutation.mutate(workflowItem.id)
    }
  }

  const handleArchive = (workflowItem: Workflow, e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm(`Are you sure you want to archive "${workflowItem.name}"?`)) {
      archiveMutation.mutate(workflowItem.id)
    }
  }

  const handleDuplicate = (workflowId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    duplicateMutation.mutate(workflowId)
  }

  const handleBackToList = () => {
    setSelectedWorkflowId(null)
    setShowTestPanel(false)
    queryClient.invalidateQueries({ queryKey: ['workflows', agentId] })
  }

  const getStatusBadge = (status: WorkflowStatus) => {
    const styles: Record<WorkflowStatus, string> = {
      draft: 'bg-slate-100 text-slate-700',
      testing: 'bg-blue-100 text-blue-700',
      published: 'bg-green-100 text-green-700',
      archived: 'bg-red-100 text-red-700',
    }
    return (
      <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium', styles[status])}>
        {status}
      </span>
    )
  }

  // Editor View
  if (selectedWorkflowId) {
    return (
      <div className="h-[calc(100vh-280px)] flex flex-col overflow-hidden bg-white">
        {/* Editor Header */}
        <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <button
              onClick={handleBackToList}
              className="flex items-center gap-1 text-slate-600 hover:text-slate-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-sm font-medium">Back to Workflows</span>
            </button>

            <div className="h-6 w-px bg-slate-200" />

            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                {workflow?.name || 'Loading...'}
              </h1>
              {workflow?.description && (
                <p className="text-xs text-slate-500 truncate max-w-md">
                  {workflow.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {/* TODO: Open workflow settings modal */ }}
              className="p-2 rounded-md text-slate-600 hover:bg-slate-100 transition-colors"
              title="Workflow Settings"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Editor Area */}
        <div className="flex-1 flex overflow-hidden relative">
          <ReactFlowProvider>
            <WorkflowEditor agentId={agentId} workflowId={selectedWorkflowId} />
          </ReactFlowProvider>

        </div>
      </div>
    )
  }

  // List View
  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-slate-900">Workflows</h3>
            <p className="text-sm text-slate-500">
              Create custom conversation flows and logic for this agent.
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn btn-primary flex items-center gap-2 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Workflow
          </button>
        </div>
      </div>

      {/* Workflows List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
        </div>
      ) : workflows.length === 0 ? (
        <div className="bg-slate-50 rounded-xl p-12 text-center border-2 border-dashed border-slate-200">
          <GitBranch className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-700 mb-2">No workflows yet</h3>
          <p className="text-slate-500 mb-6 max-w-sm mx-auto">
            Create your first workflow to customize how this agent handles conversations.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn btn-primary"
          >
            Create Workflow
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {workflows.map((workflowItem: Workflow) => (
            <div
              key={workflowItem.id}
              className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-md hover:border-primary-200 transition-all cursor-pointer group/card"
              onClick={() => setSelectedWorkflowId(workflowItem.id)}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  <div
                    className={clsx(
                      'w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border-2',
                      workflowItem.status === 'published'
                        ? 'bg-green-50 border-green-100 text-green-600'
                        : 'bg-slate-50 border-slate-100 text-slate-500'
                    )}
                  >
                    <GitBranch className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                      <h3 className="text-base font-bold text-slate-900 truncate">
                        {workflowItem.name}
                      </h3>
                      {getStatusBadge(workflowItem.status)}
                    </div>
                    {workflowItem.description && (
                      <p className="text-sm text-slate-500 mt-1 line-clamp-1">
                        {workflowItem.description}
                      </p>
                    )}
                    <div className="flex items-center gap-4 mt-3 text-[11px] font-medium text-slate-400">
                      <span className="flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                        Version {workflowItem.version}
                      </span>
                      <span>
                        Updated {format(new Date(workflowItem.updatedAt), 'MMM d, yyyy')}
                      </span>
                      {workflowItem.publishedAt && (
                        <span>
                          Published {format(new Date(workflowItem.publishedAt), 'MMM d, yyyy')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center">
                  <Menu as="div" className="relative">
                    <Menu.Button
                      onClick={(e) => e.stopPropagation()}
                      className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors focus:outline-none"
                    >
                      <MoreVertical className="w-5 h-5" />
                    </Menu.Button>

                    <Transition
                      as={Fragment}
                      enter="transition ease-out duration-100"
                      enterFrom="transform opacity-0 scale-95"
                      enterTo="transform opacity-100 scale-100"
                      leave="transition ease-in duration-75"
                      leaveFrom="transform opacity-100 scale-100"
                      leaveTo="transform opacity-0 scale-95"
                    >
                      <Menu.Items className="absolute right-0 mt-2 w-48 origin-top-right divide-y divide-slate-100 rounded-xl bg-white shadow-2xl ring-1 ring-black ring-opacity-5 focus:outline-none z-50 overflow-hidden">
                        <div className="px-1 py-1">
                          <Menu.Item>
                            {({ active }) => (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setSelectedWorkflowId(workflowItem.id)
                                }}
                                className={clsx(
                                  'group flex w-full items-center gap-2 px-3 py-2 text-sm font-semibold transition-colors',
                                  active ? 'bg-primary-50 text-primary-600' : 'text-slate-700'
                                )}
                              >
                                <Pencil className={clsx('w-4 h-4', active ? 'text-primary-500' : 'text-slate-400')} />
                                Edit Workflow
                              </button>
                            )}
                          </Menu.Item>
                          <Menu.Item>
                            {({ active }) => (
                              <button
                                onClick={(e) => handleDuplicate(workflowItem.id, e)}
                                className={clsx(
                                  'group flex w-full items-center gap-2 px-3 py-2 text-sm font-semibold transition-colors',
                                  active ? 'bg-primary-50 text-primary-600' : 'text-slate-700'
                                )}
                              >
                                <Copy className={clsx('w-4 h-4', active ? 'text-primary-500' : 'text-slate-400')} />
                                Duplicate
                              </button>
                            )}
                          </Menu.Item>
                        </div>
                        <div className="px-1 py-1">
                          {workflowItem.status !== 'archived' && (
                            <Menu.Item>
                              {({ active }) => (
                                <button
                                  onClick={(e) => handleArchive(workflowItem, e)}
                                  className={clsx(
                                    'group flex w-full items-center gap-2 px-3 py-2 text-sm font-semibold transition-colors',
                                    active ? 'bg-amber-50 text-amber-600' : 'text-slate-700'
                                  )}
                                >
                                  <Archive className={clsx('w-4 h-4', active ? 'text-amber-500' : 'text-slate-400')} />
                                  Archive
                                </button>
                              )}
                            </Menu.Item>
                          )}
                          <Menu.Item>
                            {({ active }) => (
                              <button
                                onClick={(e) => handleDelete(workflowItem, e)}
                                className={clsx(
                                  'group flex w-full items-center gap-2 px-3 py-2 text-sm font-semibold transition-colors',
                                  active ? 'bg-red-50 text-red-600' : 'text-slate-700'
                                )}
                              >
                                <Trash2 className={clsx('w-4 h-4', active ? 'text-red-500' : 'text-slate-400')} />
                                Delete
                              </button>
                            )}
                          </Menu.Item>
                        </div>
                      </Menu.Items>
                    </Transition>
                  </Menu>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h2 className="text-xl font-semibold mb-4">Create New Workflow</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Workflow Name *
                </label>
                <input
                  type="text"
                  value={newWorkflowName}
                  onChange={(e) => setNewWorkflowName(e.target.value)}
                  className="input w-full"
                  placeholder="e.g., Customer Support Flow"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  value={newWorkflowDescription}
                  onChange={(e) => setNewWorkflowDescription(e.target.value)}
                  className="input w-full min-h-[80px]"
                  placeholder="Describe what this workflow does..."
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  setNewWorkflowName('')
                  setNewWorkflowDescription('')
                }}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={createMutation.isPending}
                className="btn btn-primary"
              >
                {createMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  'Create'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
