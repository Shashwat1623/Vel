import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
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
} from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { workflowsApi, agentsApi } from '@/services/api'
import { Workflow, WorkflowStatus } from '@/types/workflow'
import clsx from 'clsx'

export default function WorkflowListPage() {
  const { agentId } = useParams<{ agentId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newWorkflowName, setNewWorkflowName] = useState('')
  const [newWorkflowDescription, setNewWorkflowDescription] = useState('')

  // Fetch agent details
  const { data: agentData } = useQuery({
    queryKey: ['agent', agentId],
    queryFn: () => agentsApi.get(agentId!),
    enabled: !!agentId,
  })

  // Fetch workflows
  const { data: workflowsData, isLoading } = useQuery({
    queryKey: ['workflows', agentId],
    queryFn: () => workflowsApi.list(agentId!),
    enabled: !!agentId,
  })

  // API returns { data: workflows[], total, page, limit } wrapped in axios response
  const workflows = workflowsData?.data?.data || []

  // Create workflow mutation
  const createMutation = useMutation({
    mutationFn: (data: { name: string; description?: string }) =>
      workflowsApi.create(agentId!, data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['workflows', agentId] })
      toast.success('Workflow created')
      setShowCreateModal(false)
      setNewWorkflowName('')
      setNewWorkflowDescription('')
      // Navigate to the new workflow
      navigate(`/admin/agents/${agentId}/workflows/${response.data.id}`)
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create workflow')
    },
  })

  // Delete workflow mutation
  const deleteMutation = useMutation({
    mutationFn: (workflowId: string) => workflowsApi.delete(agentId!, workflowId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows', agentId] })
      toast.success('Workflow deleted')
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete workflow')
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

  const handleDelete = (workflow: Workflow) => {
    if (confirm(`Are you sure you want to delete "${workflow.name}"?`)) {
      deleteMutation.mutate(workflow.id)
    }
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

  if (!agentId) {
    return <p className="p-8 text-red-500">Invalid agent ID</p>
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => navigate('/admin/agents')}
          className="text-blue-600 hover:text-blue-700 mb-2 flex items-center gap-1"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Agents
        </button>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Workflows</h1>
            <p className="text-slate-500 mt-1">
              Manage workflows for {agentData?.data?.name || 'this agent'}
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn btn-primary flex items-center gap-2"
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
        <div className="card p-12 text-center">
          <GitBranch className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-700 mb-2">No workflows yet</h3>
          <p className="text-slate-500 mb-6">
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
          {workflows.map((workflow: Workflow) => (
            <div
              key={workflow.id}
              className="card p-4 hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => navigate(`/admin/agents/${agentId}/workflows/${workflow.id}`)}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div
                    className={clsx(
                      'w-10 h-10 rounded-lg flex items-center justify-center',
                      workflow.status === 'published'
                        ? 'bg-green-100'
                        : 'bg-slate-100'
                    )}
                  >
                    <GitBranch
                      className={clsx(
                        'w-5 h-5',
                        workflow.status === 'published'
                          ? 'text-green-600'
                          : 'text-slate-500'
                      )}
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{workflow.name}</h3>
                      {getStatusBadge(workflow.status)}
                    </div>
                    {workflow.description && (
                      <p className="text-sm text-slate-500 mt-1">{workflow.description}</p>
                    )}
                    <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                      <span>Version {workflow.version}</span>
                      <span>Updated {format(new Date(workflow.updatedAt), 'MMM d, yyyy')}</span>
                      {workflow.publishedAt && (
                        <span>
                          Published {format(new Date(workflow.publishedAt), 'MMM d, yyyy')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="relative group">
                  <button
                    onClick={(e) => e.stopPropagation()}
                    className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>

                  {/* Dropdown menu */}
                  <div className="absolute right-0 top-8 bg-white rounded-lg shadow-lg border border-slate-200 py-1 min-w-[140px] opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        navigate(`/admin/agents/${agentId}/workflows/${workflow.id}`)
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="w-4 h-4" />
                      Edit
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        // TODO: Implement duplicate
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="w-4 h-4" />
                      Duplicate
                    </button>
                    {workflow.status !== 'archived' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          // TODO: Implement archive
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <Archive className="w-4 h-4" />
                        Archive
                      </button>
                    )}
                    <hr className="my-1 border-slate-100" />
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDelete(workflow)
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </div>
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
