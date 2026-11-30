import { useState } from 'react';
import type { Node } from '@xyflow/react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Flame,
  Layers,
  Play,
  Radio,
  Server,
  Zap,
} from 'lucide-react';
import {
  PROMQL_PRESETS,
  evaluatePromQl,
  type TelemetryPoint,
} from '../engine/metricsStore';
import type { ScenarioConfig } from '../engine/validator';

interface Props {
  history: TelemetryPoint[];
  nodes: Node[];
  scenario: ScenarioConfig;
  incidentActive: boolean;
}

export function ObservabilityDashboard({
  history,
  nodes,
  scenario,
  incidentActive,
}: Props) {
  const [queryInput, setQueryInput] = useState<string>(PROMQL_PRESETS[0].query);
  const [activeQuery, setActiveQuery] = useState<string>(PROMQL_PRESETS[0].query);

  const latest = history[history.length - 1] || {
    timestamp: Date.now(),
    timeLabel: '00:00:00',
    totalRps: 0,
    rps2xx: 0,
    rps4xx: 0,
    rps5xx: 0,
    p50Ms: 14,
    p90Ms: 22,
    p99Ms: 28,
    avgCpu: 35,
    avgMem: 45,
    dbPoolUsedPct: 24,
    cacheHitPct: 94,
    kafkaLag: 12,
    errorBudgetBurnRate: 0.1,
  };

  const queryResult = evaluatePromQl(activeQuery, history);

  // Pure SVG Sparkline / Area Chart generator
  const renderSvgArea = (
    series: { value: number }[],
    strokeColor: string,
    fillColor: string,
    height = 90
  ) => {
    if (series.length < 2) return null;
    const values = series.map((s) => s.value);
    const min = Math.min(...values);
    const max = Math.max(...values, min + 1);
    const range = max - min || 1;
    const width = 360;

    const points = values
      .map((v, i) => {
        const x = (i / (values.length - 1)) * width;
        const y = height - ((v - min) / range) * (height - 16) - 8;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const areaPoints = `0,${height} ${points} ${width},${height}`;

    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height, overflow: 'visible' }}
      >
        <polygon points={areaPoints} fill={fillColor} opacity={0.25} />
        <polyline
          points={points}
          fill="none"
          stroke={strokeColor}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  };

  const getStatusColor = (status: 'nominal' | 'warning' | 'critical') => {
    if (status === 'critical') return '#ef4444';
    if (status === 'warning') return '#f59e0b';
    return '#10b981';
  };

  const burnRateColor =
    latest.errorBudgetBurnRate >= 14.4
      ? '#ef4444'
      : latest.errorBudgetBurnRate >= 2
        ? '#f59e0b'
        : '#10b981';

  return (
    <div className="obs-container">
      {/* Top Banner & PromQL Console */}
      <div className="obs-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Activity size={18} color="var(--accent-blue)" />
            <span style={{ fontWeight: 800, fontSize: 15, letterSpacing: '-0.02em' }}>
              Cluster Telemetry &amp; MQL Explorer
            </span>
            <span className="obs-pill-live">
              <Radio size={11} style={{ animation: 'faultPulse 1.2s infinite' }} />
              LIVE TICK (1s)
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12 }}>
            <span>Target: <strong>{scenario.name}</strong></span>
            <span>•</span>
            <span>SLO Target: <strong>99.9% (3 nines)</strong></span>
          </div>
        </div>

        {/* Interactive Query Input */}
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <input
              className="topbar-input"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setActiveQuery(queryInput);
              }}
              placeholder="Enter PromQL / MQL query (e.g. rate(http_requests_total{status=~'5..'}[1m]))..."
              style={{
                width: '100%',
                fontFamily: 'Cascadia Code, monospace',
                fontSize: 12,
                padding: '8px 12px',
                borderRadius: 7,
              }}
            />
          </div>
          <button
            className="btn btn-primary"
            onClick={() => setActiveQuery(queryInput)}
          >
            <Play size={13} /> Run Query
          </button>
        </div>

        {/* Quick-Query Shortcut Chips */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', alignSelf: 'center' }}>
            Presets:
          </span>
          {PROMQL_PRESETS.map((p) => (
            <button
              key={p.id}
              className={`btn ${activeQuery === p.query ? 'btn-primary' : 'btn-ghost'}`}
              style={{ padding: '3px 8px', fontSize: 11 }}
              onClick={() => {
                setQueryInput(p.query);
                setActiveQuery(p.query);
              }}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* PromQL Evaluator Bar */}
      <div className="obs-query-eval-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={14} color={getStatusColor(queryResult.status)} />
            <code style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-cyan)' }}>
              {queryResult.matchedQuery}
            </code>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Vector Instant:</span>
            <span
              style={{
                fontSize: 14,
                fontFamily: 'Cascadia Code, monospace',
                fontWeight: 800,
                color: getStatusColor(queryResult.status),
              }}
            >
              {queryResult.currentValue.toLocaleString()} {queryResult.unit}
            </span>
          </div>
        </div>
      </div>

      {/* 6-Tile Observability Grid */}
      <div className="obs-grid">
        {/* Card 1: Traffic Breakdown (2xx / 5xx) */}
        <div className="obs-card">
          <div className="obs-card-header">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Layers size={14} color="#3b82f6" />
              Throughput &amp; HTTP Status Distribution
            </span>
            <span className="obs-stat-chip">
              {(latest.totalRps / 1000).toFixed(1)}k req/s
            </span>
          </div>
          <div style={{ height: 100, display: 'flex', alignItems: 'center' }}>
            {renderSvgArea(
              history.map((h) => ({ value: h.totalRps })),
              '#3b82f6',
              '#3b82f6'
            )}
          </div>
          <div className="obs-sub-stats">
            <span style={{ color: '#10b981' }}>● 2xx: {latest.rps2xx.toLocaleString()}</span>
            <span style={{ color: '#f59e0b' }}>● 4xx: {latest.rps4xx.toLocaleString()}</span>
            <span style={{ color: latest.rps5xx > 0 ? '#ef4444' : 'var(--text-muted)' }}>
              ● 5xx: {latest.rps5xx.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Card 2: Latency Quantiles */}
        <div className="obs-card">
          <div className="obs-card-header">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Zap size={14} color="#a855f7" />
              Latency Quantiles (p50 / p90 / p99)
            </span>
            <span
              className="obs-stat-chip"
              style={{ color: latest.p99Ms > 500 ? '#ef4444' : undefined }}
            >
              p99: {latest.p99Ms}ms
            </span>
          </div>
          <div style={{ height: 100, display: 'flex', alignItems: 'center' }}>
            {renderSvgArea(
              history.map((h) => ({ value: h.p99Ms })),
              latest.p99Ms > 500 ? '#ef4444' : '#a855f7',
              '#a855f7'
            )}
          </div>
          <div className="obs-sub-stats">
            <span>p50: <strong>{latest.p50Ms}ms</strong></span>
            <span>•</span>
            <span>p90: <strong>{latest.p90Ms}ms</strong></span>
            <span>•</span>
            <span style={{ color: latest.p99Ms > 500 ? '#ef4444' : undefined }}>
              p99: <strong>{latest.p99Ms}ms</strong>
            </span>
          </div>
        </div>

        {/* Card 3: SLO & Multi-Window Burn Rate */}
        <div className="obs-card">
          <div className="obs-card-header">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Flame size={14} color={burnRateColor} />
              SLO Error Budget &amp; Burn Rate
            </span>
            <span
              className="obs-stat-chip"
              style={{ background: incidentActive ? '#450a0a' : undefined, color: burnRateColor }}
            >
              Burn: {latest.errorBudgetBurnRate.toFixed(1)}x
            </span>
          </div>

          <div style={{ padding: '12px 4px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                <span>30-Day Error Budget Remaining</span>
                <strong>{incidentActive ? '81.4%' : '98.8%'}</strong>
              </div>
              <div className="obs-progress-bg">
                <div
                  className="obs-progress-fill"
                  style={{
                    width: incidentActive ? '81.4%' : '98.8%',
                    background: incidentActive ? '#ef4444' : '#10b981',
                  }}
                />
              </div>
            </div>

            <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text-muted)' }}>
              {latest.errorBudgetBurnRate >= 14.4 ? (
                <div style={{ color: '#ef4444', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={14} />
                  <strong>SEV-1 Page:</strong> Consuming 2% of budget per hour. Immediate mitigation required.
                </div>
              ) : (
                <div style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={14} />
                  <strong>Budget Stable:</strong> Normal organic degradation rate (&lt;1x).
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Card 4: Kafka Lag & Queue Backpressure */}
        <div className="obs-card">
          <div className="obs-card-header">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Activity size={14} color="#f59e0b" />
              Event Stream / Queue Backlog
            </span>
            <span
              className="obs-stat-chip"
              style={{ color: latest.kafkaLag > 1000 ? '#ef4444' : undefined }}
            >
              {latest.kafkaLag.toLocaleString()} msgs
            </span>
          </div>
          <div style={{ height: 100, display: 'flex', alignItems: 'center' }}>
            {renderSvgArea(
              history.map((h) => ({ value: h.kafkaLag })),
              latest.kafkaLag > 1000 ? '#ef4444' : '#f59e0b',
              '#f59e0b'
            )}
          </div>
          <div className="obs-sub-stats">
            <span>Partition Count: 32</span>
            <span>•</span>
            <span>Consumer Rebalances: 0</span>
            <span>•</span>
            <span>Commit ACK: 99.9%</span>
          </div>
        </div>

        {/* Card 5: DB Pool Saturation & Cache Hit */}
        <div className="obs-card">
          <div className="obs-card-header">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Database size={14} color="#06b6d4" />
              Storage &amp; In-Memory Headroom
            </span>
            <span className="obs-stat-chip">
              Hit: {latest.cacheHitPct.toFixed(0)}%
            </span>
          </div>
          <div style={{ height: 100, display: 'flex', alignItems: 'center' }}>
            {renderSvgArea(
              history.map((h) => ({ value: h.dbPoolUsedPct })),
              latest.dbPoolUsedPct > 80 ? '#ef4444' : '#06b6d4',
              '#06b6d4'
            )}
          </div>
          <div className="obs-sub-stats">
            <span style={{ color: latest.dbPoolUsedPct > 85 ? '#ef4444' : undefined }}>
              DB Conn Pool: <strong>{latest.dbPoolUsedPct}%</strong>
            </span>
            <span>•</span>
            <span>Cache Hit: <strong>{latest.cacheHitPct.toFixed(1)}%</strong></span>
          </div>
        </div>

        {/* Card 6: Live Per-Node Saturation Table */}
        <div className="obs-card" style={{ overflowY: 'auto' }}>
          <div className="obs-card-header">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Server size={14} color="var(--accent-blue)" />
              Distributed Node Saturation Matrix
            </span>
            <span className="obs-stat-chip">
              {nodes.length} Nodes Online
            </span>
          </div>

          <table className="obs-table">
            <thead>
              <tr>
                <th>Node ID</th>
                <th>Role</th>
                <th>p99</th>
                <th>Errors</th>
                <th>CPU</th>
                <th>RAM</th>
              </tr>
            </thead>
            <tbody>
              {nodes.slice(0, 6).map((n) => {
                const nm = (n.data?.metrics as Record<string, number>) || {};
                const isHot = (nm.errorRatePct ?? 0) > 5 || (nm.p99LatencyMs ?? 0) > 400;
                return (
                  <tr key={n.id} style={{ color: isHot ? '#fca5a5' : undefined }}>
                    <td style={{ fontWeight: 600 }}>{n.id}</td>
                    <td>{String(n.data?.label || '').slice(0, 16)}</td>
                    <td>{nm.p99LatencyMs ?? 14}ms</td>
                    <td>{(nm.errorRatePct ?? 0).toFixed(1)}%</td>
                    <td>{nm.cpuPct ?? 32}%</td>
                    <td>{nm.memPct ?? 42}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}