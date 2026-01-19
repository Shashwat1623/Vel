import { useState } from 'react'
import {
  Save,
  CheckCircle,
  Upload,
  Download,
  Undo2,
  Redo2,
  Loader2,
  AlertTriangle,
  Copy,
  Play,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useWorkflowStore } from '@/store/workflow'
import clsx from 'clsx'

export function WorkflowToolbar() {
  const {
    workflow,
    isDirty,
    isSaving,
    isValidating,
    validationResult,
    undoStack,
    redoStack,
    saveGraph,
    validateWorkflow,
    publishWorkflow,
    unpublishWorkflow,
    duplicateWorkflow,
    undo,
    redo,
    showTestPanel,
    setShowTestPanel,
  } = useWorkflowStore()

  const [isPublishing, setIsPublishing] = useState(false)

  const handleSave = async () => {
    try {
      await saveGraph()
      toast.success('Workflow saved')
    } catch {
      toast.error('Failed to save workflow')
    }
  }

  const handleValidate = async () => {
    if (isDirty) {
      try {
        await saveGraph()
      } catch {
        toast.error('Failed to save before validation')
        return
      }
    }

    const result = await validateWorkflow()
    if (result.valid || result.isValid) {
      toast.success('Workflow is valid')
    } else {
      toast.error(`Validation failed: ${result.errors.length} error(s)`)
    }
  }

  const handlePublish = async () => {
    if (isDirty) {
      toast.error('Please save your changes before publishing')
      return
    }

    // Validate first
    const result = await validateWorkflow()
    if (!(result.valid || result.isValid)) {
      toast.error('Please fix validation errors before publishing')
      return
    }

    setIsPublishing(true)
    try {
      await publishWorkflow()
      toast.success('Workflow published successfully')
    } catch {
      toast.error('Failed to publish workflow')
    } finally {
      setIsPublishing(false)
    }
  }

  const handleUnpublish = async () => {
    setIsPublishing(true)
    try {
      await unpublishWorkflow()
      toast.success('Workflow unpublished')
    } catch {
      toast.error('Failed to unpublish workflow')
    } finally {
      setIsPublishing(false)
    }
  }

  const handleDuplicate = async () => {
    try {
      const newWorkflow = await duplicateWorkflow()
      toast.success(`Created copy: ${newWorkflow.name}`)
    } catch {
      toast.error('Failed to duplicate workflow')
    }
  }

  const isPublished = workflow?.status === 'published'

  return (
    <div className="flex items-center gap-2 bg-white rounded-lg shadow-md px-3 py-2">
      {/* Undo/Redo */}
      <div className="flex items-center gap-1 border-r border-slate-200 pr-2">
        <button
          onClick={undo}
          disabled={undoStack.length === 0}
          className={clsx(
            'p-1.5 rounded-md transition-colors',
            undoStack.length === 0
              ? 'text-slate-300 cursor-not-allowed'
              : 'text-slate-600 hover:bg-slate-100'
          )}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={redo}
          disabled={redoStack.length === 0}
          className={clsx(
            'p-1.5 rounded-md transition-colors',
            redoStack.length === 0
              ? 'text-slate-300 cursor-not-allowed'
              : 'text-slate-600 hover:bg-slate-100'
          )}
          title="Redo (Ctrl+Y)"
        >
          <Redo2 className="w-4 h-4" />
        </button>
      </div>

      {/* Save */}
      <button
        onClick={handleSave}
        disabled={isSaving || !isDirty}
        className={clsx(
          'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
          isDirty
            ? 'bg-primary-600 text-white hover:bg-primary-700'
            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
        )}
      >
        {isSaving ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Save className="w-4 h-4" />
        )}
        Save
      </button>

      {/* Validate */}
      <button
        onClick={handleValidate}
        disabled={isValidating}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
      >
        {isValidating ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (validationResult?.valid === false || validationResult?.isValid === false) ? (
          <AlertTriangle className="w-4 h-4 text-amber-500" />
        ) : (validationResult?.valid === true || validationResult?.isValid === true) ? (
          <CheckCircle className="w-4 h-4 text-green-500" />
        ) : (
          <CheckCircle className="w-4 h-4" />
        )}
        Validate
      </button>

      <div className="w-px h-6 bg-slate-200" />

      {/* Test Node */}
      <button
        onClick={() => setShowTestPanel(!showTestPanel)}
        className={clsx(
          'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
          showTestPanel
            ? 'bg-primary-100 text-primary-700'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
        )}
        title="Test Workflow"
      >
        <Play className="w-4 h-4" />
        Test
      </button>

      <div className="w-px h-6 bg-slate-200" />

      {/* Publish/Unpublish */}
      {isPublished ? (
        <button
          onClick={handleUnpublish}
          disabled={isPublishing}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium bg-amber-100 text-amber-700 hover:bg-amber-200 transition-colors"
          title="Unpublish workflow"
        >
          {isPublishing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          Unpublish
        </button>
      ) : (
        <button
          onClick={handlePublish}
          disabled={isPublishing || isDirty || !(validationResult?.valid === true || validationResult?.isValid === true)}
          className={clsx(
            'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
            (isDirty || !(validationResult?.valid === true || validationResult?.isValid === true))
              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
              : 'bg-green-600 text-white hover:bg-green-700'
          )}
          title={
            isDirty
              ? 'Save changes before publishing'
              : !(validationResult?.valid === true || validationResult?.isValid === true)
                ? 'Validate workflow and fix errors before publishing'
                : 'Publish workflow'
          }
        >
          {isPublishing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          Publish
        </button>
      )}

      {/* Duplicate */}
      <button
        onClick={handleDuplicate}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
        title="Duplicate workflow"
      >
        <Copy className="w-4 h-4" />
      </button>

      {/* Status indicator */}
      <div className="ml-2 flex items-center gap-2">
        {workflow?.status && (
          <span
            className={clsx(
              'text-xs px-2 py-0.5 rounded-full font-medium',
              workflow.status === 'published' && 'bg-green-100 text-green-700',
              workflow.status === 'draft' && 'bg-slate-100 text-slate-600',
              workflow.status === 'testing' && 'bg-blue-100 text-blue-700',
              workflow.status === 'archived' && 'bg-red-100 text-red-700'
            )}
          >
            {workflow.status}
          </span>
        )}
      </div>
    </div>
  )
}
