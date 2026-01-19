import { useState, useEffect } from 'react'
import { X, Download, Loader2, Package, CheckCircle, AlertCircle, Clock } from 'lucide-react'
import { useQuery, useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { exportApi, workflowsApi } from '@/services/api'

interface ExportAgentModalProps {
  agentId: string
  agentName: string
  isOpen: boolean
  onClose: () => void
}

interface ExportJob {
  id: string
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'expired'
  progress?: number
  currentStep?: string
  fileSize?: number
  errorMessage?: string
  exportedNodes?: number
  exportedPrompts?: number
  warnings?: Array<{ code: string; message: string }>
}

export function ExportAgentModal({ agentId, agentName, isOpen, onClose }: ExportAgentModalProps) {
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>('')
  const [validateStrict, setValidateStrict] = useState(false)
  const [exportJobId, setExportJobId] = useState<string | null>(null)
  const [exportJob, setExportJob] = useState<ExportJob | null>(null)

  // Fetch workflows for the agent
  const { data: workflowsData, isLoading: workflowsLoading } = useQuery({
    queryKey: ['workflows', agentId],
    queryFn: () => workflowsApi.list(agentId),
    enabled: isOpen,
  })
  const workflows = workflowsData?.data?.data || []

  // Set default workflow when data loads
  useEffect(() => {
    if (workflows.length > 0 && !selectedWorkflowId) {
      // Prefer published workflow or latest
      const publishedWorkflow = workflows.find((w: any) => w.status === 'published' || w.isLatest)
      setSelectedWorkflowId(publishedWorkflow?.id || workflows[0].id)
    }
  }, [workflows, selectedWorkflowId])

  // Create export mutation
  const createExportMutation = useMutation({
    mutationFn: () => exportApi.create(agentId, {
      workflowId: selectedWorkflowId || undefined,
      validateStrict,
    }),
    onSuccess: (response) => {
      const job = response.data
      setExportJobId(job.id)
      setExportJob(job)
      toast.success('Export started')
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to start export')
    },
  })

  // Poll for export status when job is active
  useEffect(() => {
    if (!exportJobId || !exportJob) return
    if (exportJob.status === 'completed' || exportJob.status === 'failed' || exportJob.status === 'expired') {
      return
    }

    const pollInterval = setInterval(async () => {
      try {
        const response = await exportApi.getStatus(exportJobId)
        // API returns job directly, not wrapped in { job: ... }
        const updatedJob = response.data
        setExportJob(updatedJob)

        if (updatedJob.status === 'completed') {
          toast.success('Export completed!')
          clearInterval(pollInterval)
        } else if (updatedJob.status === 'failed') {
          toast.error(updatedJob.errorMessage || 'Export failed')
          clearInterval(pollInterval)
        }
      } catch (error) {
        console.error('Failed to poll export status:', error)
      }
    }, 2000)

    return () => clearInterval(pollInterval)
  }, [exportJobId, exportJob?.status])

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setSelectedWorkflowId('')
      setValidateStrict(false)
      setExportJobId(null)
      setExportJob(null)
    }
  }, [isOpen])

  const handleStartExport = () => {
    createExportMutation.mutate()
  }

  const handleDownload = async () => {
    if (!exportJobId) return

    try {
      // Use API service to download with auth headers
      const response = await exportApi.download(exportJobId)

      // Create a blob URL and trigger download
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      const fileName = `${agentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-export.zip`
      link.setAttribute('download', fileName)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (error) {
      toast.error('Failed to download export file')
      console.error('Download error:', error)
    }
  }

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'N/A'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const getStatusIcon = () => {
    if (!exportJob) return null
    switch (exportJob.status) {
      case 'pending':
        return <Clock className="w-5 h-5 text-yellow-500" />
      case 'processing':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />
      case 'failed':
        return <AlertCircle className="w-5 h-5 text-red-500" />
      default:
        return null
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-lg w-full max-w-lg shadow-xl border border-slate-200 dark:border-slate-800">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Package className="w-5 h-5" />
              Export Agent
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Export "{agentName}" as a standalone package
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!exportJob ? (
          // Configuration form
          <>
            {workflowsLoading ? (
              <div className="flex justify-center items-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
              </div>
            ) : (
              <div className="space-y-4">
                {/* Workflow selection */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Select Workflow
                  </label>
                  {workflows.length === 0 ? (
                    <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg text-sm text-yellow-700 dark:text-yellow-300">
                      No workflows found. Create a workflow first to export the agent.
                    </div>
                  ) : (
                    <select
                      value={selectedWorkflowId}
                      onChange={(e) => setSelectedWorkflowId(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md text-slate-900 dark:text-white focus:ring-primary-500 focus:border-primary-500"
                    >
                      {workflows.map((workflow: any) => (
                        <option key={workflow.id} value={workflow.id}>
                          {workflow.name}
                          {workflow.status === 'published' ? ' (Published)' : ''}
                          {workflow.isLatest ? ' (Latest)' : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Strict validation option */}
                <div>
                  <label className="flex items-center p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={validateStrict}
                      onChange={(e) => setValidateStrict(e.target.checked)}
                      className="w-4 h-4 text-primary-600 rounded border-slate-300 focus:ring-primary-500"
                    />
                    <div className="ml-3">
                      <div className="font-medium text-slate-900 dark:text-white">
                        Strict Validation
                      </div>
                      <div className="text-sm text-slate-500">
                        Fail export if validation warnings are found
                      </div>
                    </div>
                  </label>
                </div>

                {/* Export info */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg text-sm text-slate-600 dark:text-slate-400">
                  <p className="font-medium mb-1">Export includes:</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>Python backend with FastAPI</li>
                    <li>React frontend with chat interface</li>
                    <li>Docker configuration for deployment</li>
                    <li>All workflow nodes and prompts</li>
                  </ul>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleStartExport}
                disabled={createExportMutation.isPending || workflows.length === 0 || !selectedWorkflowId}
                className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {createExportMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Starting...
                  </>
                ) : (
                  <>
                    <Package className="w-4 h-4" />
                    Start Export
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          // Export progress/status view
          <div className="space-y-4">
            {/* Status header */}
            <div className="flex items-center gap-3 p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
              {getStatusIcon()}
              <div className="flex-1">
                <div className="font-medium text-slate-900 dark:text-white capitalize">
                  {exportJob.status}
                </div>
                {exportJob.currentStep && (
                  <div className="text-sm text-slate-500">
                    {exportJob.currentStep}
                  </div>
                )}
              </div>
              {exportJob.progress !== undefined && exportJob.status === 'processing' && (
                <div className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  {exportJob.progress}%
                </div>
              )}
            </div>

            {/* Progress bar */}
            {exportJob.status === 'processing' && exportJob.progress !== undefined && (
              <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                <div
                  className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${exportJob.progress}%` }}
                />
              </div>
            )}

            {/* Export stats */}
            {exportJob.status === 'completed' && (
              <div className="grid grid-cols-3 gap-4 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-700 dark:text-green-300">
                    {exportJob.exportedNodes || 0}
                  </div>
                  <div className="text-sm text-green-600 dark:text-green-400">Nodes</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-700 dark:text-green-300">
                    {exportJob.exportedPrompts || 0}
                  </div>
                  <div className="text-sm text-green-600 dark:text-green-400">Prompts</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-700 dark:text-green-300">
                    {formatFileSize(exportJob.fileSize)}
                  </div>
                  <div className="text-sm text-green-600 dark:text-green-400">Size</div>
                </div>
              </div>
            )}

            {/* Error message */}
            {exportJob.status === 'failed' && exportJob.errorMessage && (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                <div className="text-sm text-red-700 dark:text-red-300">
                  {exportJob.errorMessage}
                </div>
              </div>
            )}

            {/* Warnings */}
            {exportJob.warnings && exportJob.warnings.length > 0 && (
              <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                <div className="font-medium text-yellow-700 dark:text-yellow-300 mb-2">
                  Warnings ({exportJob.warnings.length})
                </div>
                <ul className="space-y-1 text-sm text-yellow-600 dark:text-yellow-400">
                  {exportJob.warnings.map((warning, i) => (
                    <li key={i}>• {warning.message}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Close
              </button>
              {exportJob.status === 'completed' && (
                <button
                  onClick={handleDownload}
                  className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download Package
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
