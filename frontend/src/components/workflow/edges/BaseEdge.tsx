import { memo } from 'react'
import {
    EdgeProps,
    getBezierPath,
    EdgeLabelRenderer,
    BaseEdge as ReactFlowBaseEdge,
} from '@xyflow/react'
import { X } from 'lucide-react'
import { useWorkflowStore } from '@/store/workflow'

export function BaseEdgeComponent({
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    selected,
    markerEnd,
}: EdgeProps) {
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
            <ReactFlowBaseEdge
                id={id}
                path={edgePath}
                markerEnd={markerEnd}
                style={{
                    stroke: selected ? '#3b82f6' : '#94a3b8',
                    strokeWidth: selected ? 3 : 2,
                }}
            />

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

export const BaseEdge = memo(BaseEdgeComponent)
