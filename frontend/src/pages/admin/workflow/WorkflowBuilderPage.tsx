import { useParams, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { ReactFlowProvider } from '@xyflow/react'
import { WorkflowEditor } from '@/components/workflow'
import { useWorkflowStore } from '@/store/workflow'

export default function WorkflowBuilderPage() {
  const { agentId, workflowId } = useParams<{ agentId: string; workflowId: string }>()
  const navigate = useNavigate()

  const isLoading = useWorkflowStore((s) => s.isLoading)
  const error = useWorkflowStore((s) => s.error)
  const workflow = useWorkflowStore((s) => s.workflow)
  const reset = useWorkflowStore((s) => s.reset)

  // Reset store on unmount
  useEffect(() => {
    return () => {
      reset()
    }
  }, [reset])

  if (!agentId || !workflowId) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-red-500">Invalid workflow URL</p>
      </div>
    )
  }

  // Only show the full-page loader if we don't have a workflow yet
  if (isLoading && !workflow && !error) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
          <p className="text-slate-500 text-sm animate-pulse">Initializing builder...</p>
        </div>
      </div>
    )
  }

  if (error && !workflow) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4 bg-slate-50">
        <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 text-center max-w-md">
          <p className="text-red-500 font-medium mb-4">{error}</p>
          <button
            onClick={() => navigate(`/admin/agents/${agentId}/workflows`)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors mx-auto"
          >
            Back to Workflows
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-slate-50">
      <ReactFlowProvider>
        <WorkflowEditor agentId={agentId} workflowId={workflowId} />
      </ReactFlowProvider>
    </div>
  )
}
