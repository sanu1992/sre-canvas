import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import type { EdgeLiveMetrics } from '../engine/simEngine';

interface SreEdgeProps extends EdgeProps {
  data?: {
    metrics?: EdgeLiveMetrics;
    faulty?: boolean;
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

  const strokeColor = hasErrors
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
        style={{
          ...style,
          stroke: strokeColor,
          strokeWidth: hasErrors ? 2.4 : 1.8,
          strokeDasharray: hasErrors ? '5,5' : undefined,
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
                borderColor: hasErrors ? 'rgba(239, 68, 68, 0.6)' : 'var(--border-subtle)',
                background: hasErrors ? '#450a0a' : 'var(--bg-topbar)',
                color: hasErrors ? '#fecaca' : 'var(--text-primary)',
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
            </div>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}