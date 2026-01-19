import { useState, useRef, useEffect } from 'react'
import {
  Play,
  Square,
  Send,
  Loader2,
  CheckCircle,
  XCircle,
  Clock,
  ChevronDown,
  ChevronRight,
  AlertCircle,
} from 'lucide-react'
import { useWorkflowStore } from '@/store/workflow'
import { useAuthStore } from '@/store/auth'
import { ExecutionEvent } from '@/types/workflow'
import clsx from 'clsx'

// Raw SSE event from server (snake_case)
interface RawExecutionEvent {
  event_type: string
  timestamp?: string
  node_id?: string
  node_type?: string
  data?: Record<string, any>
  token?: string
  error?: string
}

// Convert snake_case server event to camelCase
function parseServerEvent(raw: RawExecutionEvent): ExecutionEvent {
  return {
    eventType: raw.event_type as ExecutionEvent['eventType'],
    timestamp: raw.timestamp || new Date().toISOString(),
    nodeId: raw.node_id,
    nodeType: raw.node_type,
    data: raw.data,
    token: raw.token,
    error: raw.error,
  }
}

interface WorkflowTestRunnerProps {
  agentId: string
  workflowId: string
  onClose?: () => void
}

interface ExecutionStep {
  nodeId: string
  nodeType: string
  status: 'running' | 'completed' | 'error'
  startTime: number
  endTime?: number
  data?: Record<string, any>
  error?: string
}

export function WorkflowTestRunner({ agentId, workflowId, onClose }: WorkflowTestRunnerProps) {
  const { accessToken } = useAuthStore()
  const { workflow, nodes } = useWorkflowStore()

  const [testMessage, setTestMessage] = useState('')
  const [isRunning, setIsRunning] = useState(false)
  const [executionSteps, setExecutionSteps] = useState<ExecutionStep[]>([])
  const [finalResponse, setFinalResponse] = useState<string | null>(null)
  const [awaitingInput, setAwaitingInput] = useState<Record<string, any> | null>(null)
  const [userInputValue, setUserInputValue] = useState('')
  const [expandedSteps, setExpandedSteps] = useState<Set<string>>(new Set())
  const [streamTokens, setStreamTokens] = useState('')

  const eventSourceRef = useRef<EventSource | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [executionSteps, streamTokens])

  const handleStartTest = async () => {
    if (!testMessage.trim() || isRunning) return

    setIsRunning(true)
    setExecutionSteps([])
    setFinalResponse(null)
    setAwaitingInput(null)
    setStreamTokens('')

    // Use fetch with POST for SSE (EventSource only supports GET)
    const AI_RUNTIME_URL = import.meta.env.VITE_AI_RUNTIME_URL || ''

    try {
      const response = await fetch(`${AI_RUNTIME_URL}/api/workflows/${agentId}/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          workflow_id: workflowId,
          test_message: testMessage,
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        throw new Error('No response body')
      }

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const rawEvent = JSON.parse(line.slice(6)) as RawExecutionEvent
              const event = parseServerEvent(rawEvent)
              handleExecutionEvent(event)
            } catch (e) {
              console.error('Failed to parse event:', e)
            }
          }
        }
      }
    } catch (error) {
      console.error('Test execution error:', error)
      setFinalResponse(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setIsRunning(false)
    }
  }

  const handleExecutionEvent = (event: ExecutionEvent) => {
    switch (event.eventType) {
      case 'node_started':
        setExecutionSteps((prev) => [
          ...prev,
          {
            nodeId: event.nodeId || '',
            nodeType: event.nodeType || '',
            status: 'running',
            startTime: Date.now(),
          },
        ])
        break

      case 'node_completed':
        setExecutionSteps((prev) =>
          prev.map((step) =>
            step.nodeId === event.nodeId
              ? {
                  ...step,
                  status: 'completed' as const,
                  endTime: Date.now(),
                  data: event.data,
                }
              : step
          )
        )
        break

      case 'node_error':
        setExecutionSteps((prev) =>
          prev.map((step) =>
            step.nodeId === event.nodeId
              ? {
                  ...step,
                  status: 'error' as const,
                  endTime: Date.now(),
                  error: event.error,
                }
              : step
          )
        )
        break

      case 'token_stream':
        if (event.token) {
          setStreamTokens((prev) => prev + event.token)
        }
        break

      case 'execution_complete':
        setFinalResponse(event.data?.response_text || streamTokens || 'Workflow completed')
        setIsRunning(false)
        break

      case 'execution_error':
        setFinalResponse(`Error: ${event.error}`)
        setIsRunning(false)
        break

      case 'awaiting_input':
        setAwaitingInput(event.data?.input_request || event.data)
        break
    }
  }

  const handleStop = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
    }
    setIsRunning(false)
  }

  const handleSubmitInput = async () => {
    if (!awaitingInput || !userInputValue.trim()) return

    // For now, just show that input was submitted
    // In a full implementation, this would resume the workflow
    setAwaitingInput(null)
    setUserInputValue('')
  }

  const toggleStep = (nodeId: string) => {
    const newExpanded = new Set(expandedSteps)
    if (newExpanded.has(nodeId)) {
      newExpanded.delete(nodeId)
    } else {
      newExpanded.add(nodeId)
    }
    setExpandedSteps(newExpanded)
  }

  const getNodeName = (nodeId: string) => {
    const node = nodes.find((n) => n.id === nodeId)
    return node?.name || nodeId
  }

  return (
    <div className="flex flex-col h-full bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-4 py-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Test Workflow</h3>
          {onClose && (
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600"
            >
              <XCircle className="w-5 h-5" />
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Test "{workflow?.name}" with sample input
        </p>
      </div>

      {/* Test Input */}
      <div className="p-4 bg-white border-b border-slate-200">
        <div className="flex gap-2">
          <input
            type="text"
            value={testMessage}
            onChange={(e) => setTestMessage(e.target.value)}
            placeholder="Enter test message..."
            className="flex-1 input text-sm"
            disabled={isRunning}
            onKeyDown={(e) => e.key === 'Enter' && handleStartTest()}
          />
          {isRunning ? (
            <button
              onClick={handleStop}
              className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 flex items-center gap-1"
            >
              <Square className="w-4 h-4" />
              Stop
            </button>
          ) : (
            <button
              onClick={handleStartTest}
              disabled={!testMessage.trim()}
              className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
            >
              <Play className="w-4 h-4" />
              Run
            </button>
          )}
        </div>
      </div>

      {/* Execution Steps */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-2">
        {executionSteps.length === 0 && !isRunning && (
          <div className="text-center py-8 text-slate-500">
            <Play className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>Enter a test message and click Run to test the workflow</p>
          </div>
        )}

        {executionSteps.map((step, index) => (
          <div
            key={`${step.nodeId}-${index}`}
            className="bg-white rounded-lg border border-slate-200 overflow-hidden"
          >
            <button
              onClick={() => toggleStep(step.nodeId)}
              className="w-full flex items-center gap-3 px-3 py-2 hover:bg-slate-50"
            >
              {expandedSteps.has(step.nodeId) ? (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              )}

              {step.status === 'running' && (
                <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
              )}
              {step.status === 'completed' && (
                <CheckCircle className="w-4 h-4 text-green-500" />
              )}
              {step.status === 'error' && (
                <XCircle className="w-4 h-4 text-red-500" />
              )}

              <span className="flex-1 text-left text-sm font-medium text-slate-700">
                {getNodeName(step.nodeId)}
              </span>

              <span className="text-xs text-slate-400">
                {step.nodeType}
              </span>

              {step.endTime && (
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {step.endTime - step.startTime}ms
                </span>
              )}
            </button>

            {expandedSteps.has(step.nodeId) && (
              <div className="px-3 py-2 bg-slate-50 border-t border-slate-100">
                {step.error ? (
                  <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
                    {step.error}
                  </div>
                ) : step.data ? (
                  <pre className="text-xs text-slate-600 overflow-x-auto">
                    {JSON.stringify(step.data, null, 2)}
                  </pre>
                ) : (
                  <span className="text-xs text-slate-400 italic">No data</span>
                )}
              </div>
            )}
          </div>
        ))}

        {/* Streaming tokens */}
        {streamTokens && (
          <div className="bg-white rounded-lg border border-slate-200 p-3">
            <div className="text-xs text-slate-500 mb-1">AI Response:</div>
            <div className="text-sm text-slate-700 whitespace-pre-wrap">
              {streamTokens}
              {isRunning && <span className="animate-pulse">|</span>}
            </div>
          </div>
        )}

        {/* Awaiting Input */}
        {awaitingInput && (
          <div className="bg-blue-50 rounded-lg border border-blue-200 p-3">
            <div className="flex items-center gap-2 text-blue-700 mb-2">
              <AlertCircle className="w-4 h-4" />
              <span className="font-medium text-sm">Awaiting User Input</span>
            </div>
            <p className="text-sm text-blue-600 mb-2">{awaitingInput.prompt}</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={userInputValue}
                onChange={(e) => setUserInputValue(e.target.value)}
                placeholder={awaitingInput.placeholder || 'Enter your response...'}
                className="flex-1 input text-sm"
              />
              <button
                onClick={handleSubmitInput}
                className="px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center gap-1 text-sm"
              >
                <Send className="w-4 h-4" />
                Submit
              </button>
            </div>
          </div>
        )}

        {/* Final Response */}
        {finalResponse && !isRunning && (
          <div
            className={clsx(
              'rounded-lg border p-3',
              finalResponse.startsWith('Error:')
                ? 'bg-red-50 border-red-200'
                : 'bg-green-50 border-green-200'
            )}
          >
            <div className="flex items-center gap-2 mb-1">
              {finalResponse.startsWith('Error:') ? (
                <XCircle className="w-4 h-4 text-red-500" />
              ) : (
                <CheckCircle className="w-4 h-4 text-green-500" />
              )}
              <span
                className={clsx(
                  'font-medium text-sm',
                  finalResponse.startsWith('Error:') ? 'text-red-700' : 'text-green-700'
                )}
              >
                {finalResponse.startsWith('Error:') ? 'Execution Failed' : 'Execution Complete'}
              </span>
            </div>
            <p
              className={clsx(
                'text-sm whitespace-pre-wrap',
                finalResponse.startsWith('Error:') ? 'text-red-600' : 'text-green-600'
              )}
            >
              {finalResponse}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
