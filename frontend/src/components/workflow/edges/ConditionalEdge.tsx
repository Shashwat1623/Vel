import { memo } from 'react'
import {
  EdgeProps,
  getBezierPath,
  EdgeLabelRenderer,
  BaseEdge,
} from '@xyflow/react'
import { X } from 'lucide-react'
import { WorkflowEdge } from '@/types/workflow'
import { useWorkflowStore } from '@/store/workflow'

interface ConditionalEdgeData {
  workflowEdge: WorkflowEdge
  condition?: string
}

function ConditionalEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
  markerEnd,
}: EdgeProps) {
  const edgeData = data as ConditionalEdgeData | undefined
  const condition = edgeData?.condition
  const deleteEdges = useWorkflowStore((s) => s.deleteEdges)
  const isLocked = useWorkflowStore((s) => s.isLocked)

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  })

  const onEdgeClick = (evt: React.MouseEvent) => {
    evt.stopPropagation()
    if (!isLocked) {
      deleteEdges([id])
    }
  }

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: selected ? '#3b82f6' : condition ? '#f59e0b' : '#94a3b8',
          strokeWidth: selected ? 3 : 2,
          strokeDasharray: condition ? '5 5' : undefined,
        }}
      />

      {/* Condition Label */}
      {condition && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
              marginTop: '-20px', // Shift up to avoid overlap with delete button
            }}
            className="nodrag nopan"
          >
            <div className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded-md border border-amber-200 shadow-sm max-w-[150px] truncate">
              {condition}
            </div>
          </div>
        </EdgeLabelRenderer>
      )}

      {/* Delete Button */}
      {(selected && !isLocked) && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
              zIndex: 1000,
            }}
            className="nodrag nopan"
          >
            <button
              onClick={onEdgeClick}
              className="w-7 h-7 bg-white border-[3px] border-slate-900 rounded-full flex items-center justify-center text-red-600 hover:bg-red-600 hover:text-white hover:border-red-600 shadow-xl transition-all active:scale-95"
              title="Remove connection"
            >
              <X className="w-4 h-4 stroke-[4]" />
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

export const ConditionalEdge = memo(ConditionalEdgeComponent)
