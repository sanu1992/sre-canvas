import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import { X } from 'lucide-react';
import type { EdgeLiveMetrics } from '../engine/simEngine';

interface SreEdgeProps extends EdgeProps {
  data?: {
    metrics?: EdgeLiveMetrics;
    faulty?: boolean;
    onDelete?: (id: string) => void;
  };
}

export function SreEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  selected,
  data,
}: SreEdgeProps) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const m = data?.metrics;
  const hasErrors = (m?.errorRatePct ?? 0) > 5.0;

  const strokeColor = selected
    ? '#38bdf8'
    : hasErrors
      ? '#ef4444'
      : (m?.p99LatencyMs ?? 0) > 400
        ? '#f59e0b'
        : 'rgba(59, 130, 246, 0.65)';

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        interactionWidth={24}
        style={{
          ...style,
          stroke: strokeColor,
          strokeWidth: selected ? 3 : hasErrors ? 2.4 : 1.8,
          strokeDasharray: hasErrors ? '5,5' : undefined,
          filter: selected ? 'drop-shadow(0 0 6px rgba(56, 189, 248, 0.6))' : undefined,
          cursor: 'pointer',
        }}
      />
      {m && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
              zIndex: 10,
            }}
            title={`${m.protocol} • ${m.activeVerbs}`}
          >
            <div
              className="edge-traffic-pill"
              style={{
                borderColor: selected
                  ? '#38bdf8'
                  : hasErrors
                    ? 'rgba(239, 68, 68, 0.6)'
                    : 'var(--border-subtle)',
                background: hasErrors ? '#450a0a' : 'var(--bg-topbar)',
                color: hasErrors ? '#fecaca' : 'var(--text-primary)',
                boxShadow: selected ? '0 0 10px rgba(56, 189, 248, 0.45)' : undefined,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <span className="edge-proto-tag">{m.protocol}</span>
              <span>{(m.rps / 1000).toFixed(1)}k rps</span>
              <span style={{ color: hasErrors ? '#f87171' : 'var(--text-muted)' }}>
                {m.p99LatencyMs}ms
              </span>
              {hasErrors && (
                <span style={{ color: '#ef4444', fontWeight: 800 }}>
                  {m.errorRatePct.toFixed(0)}% err
                </span>
              )}

              {/* Instant Delete Button */}
              <button
                type="button"
                title="Delete wire"
                onClick={(e) => {
                  e.stopPropagation();
                  data?.onDelete?.(id);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(239, 68, 68, 0.2)',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                  borderRadius: '50%',
                  width: 15,
                  height: 15,
                  padding: 0,
                  color: '#f87171',
                  cursor: 'pointer',
                  marginLeft: 3,
                }}
              >
                <X size={10} />
              </button>
            </div>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}