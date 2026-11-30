import { useCallback, useEffect, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  Handle,
  Position,
  type Connection,
  type Node,
} from '@xyflow/react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Boxes,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  FileText,
  Flame,
  GitBranch,
  Globe,
  LineChart,
  Palette,
  Play,
  RotateCcw,
  Server,
  ShieldAlert,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  SCENARIOS,
  validateArchitecture,
  type IncidentState,
  type ScenarioId,
  type ValidationIssue,
} from './engine/validator';
import {
  TOPOLOGIES,
  generateCentralizedLogs,
  tickSimulation,
  type CentralizedLogEntry,
  type NodeLiveMetrics,
} from './engine/simEngine';
import type { TelemetryPoint } from './engine/metricsStore';
import { queryLocalAi, type AiConfig } from './engine/ollamaClient';
import { MicroTerminal } from './components/MicroTerminal';
import { PythonLab } from './components/PythonLab';
import { ObservabilityDashboard } from './components/ObservabilityDashboard';
import { GlobalLogStreamDrawer } from './components/GlobalLogStreamDrawer';
import { SreEdge } from './components/SreEdge';

type ThemeId = 'light' | 'slate' | 'nord' | 'midnight';
type NodeCategory = 'network' | 'compute' | 'data' | 'cicd' | 'k8s' | 'logging';

interface SreNodeData {
  label: string;
  sub?: string;
  kind: string;
  faulty?: boolean;
  healthy?: boolean;
  metrics?: NodeLiveMetrics;
  onDelete?: (id: string) => void;
}

const CLI_KINDS = new Set([
  'customer',
  'dns',
  'cdn',
  'waf',
  'lb',
  'gateway',
  'app',
  'mail',
  'cache',
  'queue',
  'db',
  'storage',
  'git_repo',
  'ci_runner',
  'sec_scan',
  'registry',
  'argocd',
  'k8s_ingress',
  'k8s_svc',
  'k8s_pod',
  'k8s_hpa',
  'log_shipper',
  'log_indexer',
]);

function getCategory(kind: string): NodeCategory {
  if (['log_shipper', 'log_indexer'].includes(kind)) return 'logging';
  if (['customer', 'dns', 'cdn', 'waf', 'lb', 'gateway'].includes(kind)) return 'network';
  if (['cache', 'queue', 'db', 'storage'].includes(kind)) return 'data';
  if (['git_repo', 'ci_runner', 'sec_scan', 'registry', 'argocd'].includes(kind)) return 'cicd';
  if (['k8s_ingress', 'k8s_svc', 'k8s_pod', 'k8s_hpa'].includes(kind)) return 'k8s';
  return 'compute';
}

function CategoryIcon({ cat }: { cat: NodeCategory }) {
  if (cat === 'logging') return <FileText size={13} color="#f43f5e" />;
  if (cat === 'network') return <Globe size={13} color="#06b6d4" />;
  if (cat === 'data') return <Database size={13} color="#a855f7" />;
  if (cat === 'cicd') return <GitBranch size={13} color="#f59e0b" />;
  if (cat === 'k8s') return <Boxes size={13} color="#10b981" />;
  return <Cpu size={13} color="#3b82f6" />;
}

function SreNode({ id, data }: { id: string; data: SreNodeData }) {
  const cat = getCategory(data.kind);
  const isCli = CLI_KINDS.has(data.kind);
  const m = data.metrics;
  const stateCls =
    data.faulty || m?.disconnected
      ? 'critical-fault'
      : data.healthy
        ? 'healthy-node'
        : '';

  return (
    <div className={`sre-node cat-${cat} ${stateCls}`} style={{ position: 'relative' }}>
      <Handle type="target" position={Position.Top} style={{ background: '#64748b' }} />
      <button
        title="Delete node"
        onClick={(e) => {
          e.stopPropagation();
          data.onDelete?.(id);
        }}
        style={{
          position: 'absolute',
          top: 6,
          right: 6,
          background: 'transparent',
          border: 'none',
          color: '#64748b',
          cursor: 'pointer',
          padding: 2,
          lineHeight: 1,
        }}
      >
        <X size={13} />
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingRight: 16 }}>
        <CategoryIcon cat={cat} />
        <span style={{ fontWeight: 700, fontSize: 13 }}>{data.label}</span>
        {m?.disconnected && (
          <span
            style={{
              fontSize: 9,
              fontWeight: 800,
              padding: '1px 5px',
              borderRadius: 4,
              background: '#ef4444',
              color: '#fff',
            }}
          >
            WIRE CUT
          </span>
        )}
      </div>
      {data.sub && (
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{data.sub}</div>
      )}

      {m && (
        <div className="node-live-metrics-bar">
          <span>{m.p99LatencyMs}ms</span>
          <span>•</span>
          <span style={{ color: m.errorRatePct > 5 ? '#ef4444' : undefined }}>
            {m.errorRatePct > 0 ? `${m.errorRatePct.toFixed(1)}% err` : '0% err'}
          </span>
          <span>•</span>
          <span>CPU {m.cpuPct}%</span>
          {m.connPoolUsed !== undefined && data.kind === 'db' && (
            <>
              <span>•</span>
              <span style={{ color: m.connPoolUsed > 90 ? '#ef4444' : undefined }}>
                Pool {m.connPoolUsed}/{m.connPoolMax}
              </span>
            </>
          )}
          {m.bufferUsedPct !== undefined && data.kind === 'log_shipper' && (
            <>
              <span>•</span>
              <span style={{ color: m.bufferUsedPct > 80 ? '#ef4444' : undefined }}>
                Buffer {m.bufferUsedPct}%
              </span>
            </>
          )}
          {m.logIngestMBps !== undefined && data.kind === 'log_indexer' && (
            <>
              <span>•</span>
              <span>{m.logIngestMBps} MB/s</span>
            </>
          )}
          {m.cacheHitPct !== undefined && data.kind === 'cache' && (
            <>
              <span>•</span>
              <span>Hit {m.cacheHitPct.toFixed(0)}%</span>
            </>
          )}
          {m.queueLag !== undefined && data.kind === 'queue' && (
            <>
              <span>•</span>
              <span style={{ color: m.queueLag > 1000 ? '#ef4444' : undefined }}>
                Lag: {m.queueLag > 1000 ? `${(m.queueLag / 1000).toFixed(0)}k` : m.queueLag}
              </span>
            </>
          )}
        </div>
      )}

      {isCli && (
        <div className="node-cli-pill">
          <Terminal size={9} style={{ verticalAlign: 'middle', marginRight: 3 }} />
          Playbook &amp; CLI
        </div>
      )}
      <Handle type="source" position={Position.Bottom} style={{ background: '#64748b' }} />
    </div>
  );
}

const nodeTypes = { sreNode: SreNode };
const edgeTypes = { sreEdge: SreEdge };

const PALETTE_GROUPS: {
  title: string;
  color: string;
  items: { kind: string; label: string; sub: string }[];
}[] = [
  {
    title: 'Centralized Logging & Observability',
    color: '#f43f5e',
    items: [
      { kind: 'log_shipper', label: 'Log Shipper Daemon', sub: 'Fluentbit / Vector (DaemonSet)' },
      { kind: 'queue', label: 'Kafka Raw Logs', sub: 'Buffered Stream (LZ4)' },
      { kind: 'log_indexer', label: 'Log Indexer (ClickHouse / ES)', sub: 'Columnar Store / Inverted Index' },
      { kind: 'storage', label: 'Cold S3 Archive', sub: 'Parquet / Gzip Long-term Storage' },
    ],
  },
  {
    title: 'Edge & Network',
    color: '#06b6d4',
    items: [
      { kind: 'customer', label: 'Customer / Client', sub: 'Browser / Mobile' },
      { kind: 'dns', label: 'DNS', sub: 'Route53 / CoreDNS' },
      { kind: 'cdn', label: 'CDN', sub: 'Edge Cache' },
      { kind: 'waf', label: 'WAF / Rate Limiter', sub: 'DDoS & Throttling' },
      { kind: 'lb', label: 'Load Balancer', sub: 'Nginx / HAProxy' },
      { kind: 'gateway', label: 'API Gateway', sub: 'Auth & Routing' },
    ],
  },
  {
    title: 'Compute & Data',
    color: '#a855f7',
    items: [
      { kind: 'app', label: 'App Instance', sub: 'Port 8080' },
      { kind: 'mail', label: 'Mail Server', sub: 'SMTP / IMAP' },
      { kind: 'cache', label: 'Redis Cache', sub: 'In-Memory Store' },
      { kind: 'queue', label: 'Message Queue', sub: 'Kafka / RabbitMQ' },
      { kind: 'db', label: 'Primary Database', sub: 'Postgres / MySQL' },
      { kind: 'storage', label: 'Object Storage', sub: 'S3 / MinIO' },
    ],
  },
  {
    title: 'Kubernetes & GitOps CI/CD',
    color: '#10b981',
    items: [
      { kind: 'git_repo', label: 'Git Repo', sub: 'Source & Manifests' },
      { kind: 'ci_runner', label: 'CI Runner', sub: 'GitHub Actions / GitLab' },
      { kind: 'sec_scan', label: 'Security Scanner', sub: 'Trivy / SAST / SBOM' },
      { kind: 'registry', label: 'Container Registry', sub: 'Docker / GHCR / ECR' },
      { kind: 'argocd', label: 'ArgoCD', sub: 'GitOps Reconciler' },
      { kind: 'k8s_ingress', label: 'K8s Ingress', sub: 'NGINX / Gateway API' },
      { kind: 'k8s_svc', label: 'K8s Service', sub: 'ClusterIP / LB' },
      { kind: 'k8s_pod', label: 'K8s Deployment', sub: 'Pods Workload' },
      { kind: 'k8s_hpa', label: 'K8s HPA / KEDA', sub: 'Autoscaler' },
    ],
  },
];

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('sre-canvas-theme') as ThemeId | null;
    return saved || 'slate';
  });
  const [activeTab, setActiveTab] = useState<'canvas' | 'obs' | 'python'>('canvas');
  const [ollamaModel, setOllamaModel] = useState<string>('qwen3-vl-16k');
  const [aiMode, setAiMode] = useState<'critique' | 'interview' | 'rca'>('critique');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('payment');
  const [stressMultiplier, setStressMultiplier] = useState<number>(1);
  const [searchTerm, setSearchTerm] = useState('');

  const [nodes, setNodes, onNodesChange] = useNodesState(TOPOLOGIES.payment.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(TOPOLOGIES.payment.edges);

  const [apiCritical, setApiCritical] = useState(true);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [aiCritique, setAiCritique] = useState<string>('');
  const [critiquing, setCritiquing] = useState(false);

  const [systemAvail, setSystemAvail] = useState(99.98);
  const [systemP99, setSystemP99] = useState(18);
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetryPoint[]>([]);
  const [centralizedLogs, setCentralizedLogs] = useState<CentralizedLogEntry[]>([]);
  const [showGlobalLogs, setShowGlobalLogs] = useState(true);

  const [incident, setIncident] = useState<IncidentState>({
    active: false,
    resolved: false,
    scenario: SCENARIOS.payment,
    faultyNodeId: null,
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('sre-canvas-theme', theme);
  }, [theme]);

  const runSimStep = useCallback(
    (currentNodes: Node[], currentEdges: typeof edges) => {
      const activeFault = incident.active && !incident.resolved ? incident.scenario.rootCause : 'NONE';
      const baseRps = TOPOLOGIES[scenarioId]?.defaultRps || 5000;

      const sim = tickSimulation(
        currentNodes,
        currentEdges,
        incident.faultyNodeId,
        activeFault,
        baseRps,
        stressMultiplier
      );

      setSystemAvail(sim.systemAvailability);
      setSystemP99(sim.systemP99);

      const newLogs = generateCentralizedLogs(
        currentNodes,
        activeFault,
        incident.faultyNodeId,
        sim.nodeMetrics,
        stressMultiplier
      );
      if (newLogs.length > 0) {
        setCentralizedLogs((prev) => [...prev.slice(-300), ...newLogs]);
      }

      const now = new Date();
      const timeLabel = now.toTimeString().split(' ')[0];
      const allNodeMetrics = Object.values(sim.nodeMetrics);
      const totalRps = allNodeMetrics.reduce((s, m) => s + m.rps, 0) || baseRps * stressMultiplier;
      const avgErr = allNodeMetrics.length
        ? allNodeMetrics.reduce((s, m) => s + m.errorRatePct, 0) / allNodeMetrics.length
        : 0;
      const rps5xx = Math.round((totalRps * avgErr) / 100);
      const rps4xx = Math.round(totalRps * 0.02);
      const rps2xx = Math.max(0, totalRps - rps5xx - rps4xx);
      const dbNode = allNodeMetrics.find((m) => m.connPoolUsed !== undefined);
      const cacheNode = allNodeMetrics.find((m) => m.cacheHitPct !== undefined);
      const queueNode = allNodeMetrics.find((m) => m.queueLag !== undefined);
      const indexerNode = allNodeMetrics.find((m) => m.logIngestMBps !== undefined);

      const burnRate =
        sim.systemAvailability < 90 ? 14.4 : sim.systemAvailability < 99.5 ? 3.6 : 0.08;

      const newPoint: TelemetryPoint = {
        timestamp: now.getTime(),
        timeLabel,
        totalRps,
        rps2xx,
        rps4xx,
        rps5xx,
        p50Ms: Math.round(sim.systemP99 * 0.4),
        p90Ms: Math.round(sim.systemP99 * 0.75),
        p99Ms: sim.systemP99,
        avgCpu: Math.round(
          allNodeMetrics.reduce((s, m) => s + m.cpuPct, 0) / (allNodeMetrics.length || 1)
        ),
        avgMem: Math.round(
          allNodeMetrics.reduce((s, m) => s + m.memPct, 0) / (allNodeMetrics.length || 1)
        ),
        dbPoolUsedPct: dbNode?.connPoolUsed
          ? Math.round((dbNode.connPoolUsed / (dbNode.connPoolMax || 100)) * 100)
          : 24,
        cacheHitPct: cacheNode?.cacheHitPct ?? 94.2,
        kafkaLag: queueNode?.queueLag ?? 12,
        logIngestMBps: indexerNode?.logIngestMBps ?? 180,
        errorBudgetBurnRate: burnRate,
      };

      setTelemetryHistory((prev) => [...prev.slice(-39), newPoint]);

      setNodes((nds) =>
        nds.map((n) => ({
          ...n,
          data: {
            ...n.data,
            metrics: sim.nodeMetrics[n.id],
          },
        }))
      );

      setEdges((eds) =>
        eds.map((e) => ({
          ...e,
          data: {
            ...e.data,
            metrics: sim.edgeMetrics[e.id],
            faulty: (sim.edgeMetrics[e.id]?.errorRatePct ?? 0) > 5,
          },
        }))
      );
    },
    [incident, scenarioId, stressMultiplier, setNodes, setEdges]
  );

  useEffect(() => {
    runSimStep(nodes, edges);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edges.length, stressMultiplier]);

  useEffect(() => {
    const interval = setInterval(() => {
      runSimStep(nodes, edges);
    }, 1000);
    return () => clearInterval(interval);
  }, [nodes, edges, runSimStep]);

  const deleteNodeById = useCallback(
    (id: string) => {
      setNodes((nds) => nds.filter((n) => n.id !== id));
      setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
      setSelectedNode((prev) => (prev?.id === id ? null : prev));
    },
    [setNodes, setEdges]
  );

  const deleteEdgeById = useCallback(
    (id: string) => {
      setEdges((eds) => eds.filter((e) => e.id !== id));
    },
    [setEdges]
  );

  const nodesWithDelete: Node[] = nodes.map((n) => ({
    ...n,
    data: { ...n.data, onDelete: deleteNodeById },
  }));

  const edgesWithDelete = edges.map((e) => ({
    ...e,
    data: {
      ...e.data,
      onDelete: deleteEdgeById,
    },
  }));

  const loadScenarioTopology = (newScenarioId: ScenarioId) => {
    setScenarioId(newScenarioId);
    setStressMultiplier(1);
    const topo = TOPOLOGIES[newScenarioId] || TOPOLOGIES.payment;
    setNodes(topo.nodes);
    setEdges(topo.edges);
    setIssues([]);
    setSelectedNode(null);
    setAiCritique('');
    setIncident({
      active: false,
      resolved: false,
      scenario: SCENARIOS[newScenarioId] || SCENARIOS.payment,
      faultyNodeId: null,
    });
  };

  const onConnect = useCallback(
    (params: Connection) =>
      setEdges((eds) => addEdge({ ...params, type: 'sreEdge', animated: true }, eds)),
    [setEdges]
  );

  const addNodeFromPalette = (kind: string, label: string, sub: string) => {
    const id = `${kind}-${Date.now().toString().slice(-4)}`;
    setNodes((nds) => [
      ...nds,
      {
        id,
        type: 'sreNode',
        position: { x: 200 + Math.random() * 160, y: 140 + Math.random() * 160 },
        data: { label, sub, kind },
      },
    ]);
  };

  const clearCanvas = () => {
    setNodes([]);
    setEdges([]);
    setIssues([]);
    setSelectedNode(null);
    setAiCritique('');
    setIncident((prev) => ({ ...prev, active: false, resolved: false, faultyNodeId: null }));
  };

  const runValidation = () => {
    setIssues(validateArchitecture(nodes, edges, apiCritical, scenarioId));
  };

  const runAiFunction = async () => {
    setSelectedNode(null);
    setCritiquing(true);
    setAiCritique(`Running ${aiMode.toUpperCase()} via local Ollama (${ollamaModel})...`);

    const summary = {
      service: SCENARIOS[scenarioId].name,
      stressMultiplier: `${stressMultiplier}x`,
      activeIncident: incident.active && !incident.resolved ? incident.scenario.summary : 'None',
      apiCritical,
      liveP99Latency: `${systemP99}ms`,
      liveAvailability: `${systemAvail}%`,
      nodes: nodes.map((n) => ({ id: n.id, label: n.data.label, kind: n.data.kind, metrics: n.data.metrics })),
      edges: edges.map((e) => `${e.source} -> ${e.target}`),
    };

    const modeInstructions =
      aiMode === 'interview'
        ? 'Act as a Staff SRE interviewer. Ask 2 sharp, probing architectural & failure-mode questions tailored to this exact service and live metrics, without giving away the full answer.'
        : aiMode === 'rca'
          ? 'Act as an Incident Commander. Write a concise RCA summary: Impact, Likely Root Cause / Cascade, Immediate Mitigation Steps, and Long-Term Preventive Fix.'
          : 'Act as a Principal SRE / Distributed Systems interviewer. Give: 1) Score out of 10, 2) Top 2 SPOFs or bottlenecks, 3) One concrete architectural improvement.';

    const prompt = `${modeInstructions}\n\nContext JSON:\n${JSON.stringify(summary, null, 2)}`;

    const aiCfg: AiConfig = { provider: 'ollama', model: ollamaModel };
    const reply = await queryLocalAi(prompt, aiCfg);
    setAiCritique(reply);
    setCritiquing(false);
  };

  const injectIncident = () => {
    const cfg = SCENARIOS[scenarioId];
    const target =
      nodes.find((n) => n.data.kind === cfg.targetKind) ||
      nodes.find((n) => n.data.kind === 'k8s_pod' || n.data.kind === 'app' || n.data.kind === 'log_indexer') ||
      nodes[nodes.length - 1];

    if (!target) {
      setIssues([{ severity: 'error', message: `Add a ${cfg.targetKind.toUpperCase()} node first to inject this incident.` }]);
      return;
    }

    setIncident({
      active: true,
      resolved: false,
      scenario: cfg,
      faultyNodeId: target.id,
    });

    setNodes((nds) =>
      nds.map((n) =>
        n.id === target.id
          ? { ...n, data: { ...n.data, faulty: true, healthy: false } }
          : { ...n, data: { ...n.data, faulty: false } }
      )
    );
  };

  const resolveIncident = useCallback(() => {
    setIncident((prev) => ({ ...prev, resolved: true }));
    setNodes((nds) =>
      nds.map((n) =>
        n.data.faulty ? { ...n, data: { ...n.data, faulty: false, healthy: true } } : n
      )
    );
  }, [setNodes]);

  return (
    <div className="app-layout">
      <div className="topbar">
        <div className="topbar-title">
          <div className="brand-badge">
            <Server size={16} color="#3b82f6" />
            SRE-Canvas
          </div>

          <div className="tab-group">
            <button
              className={`btn ${activeTab === 'canvas' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveTab('canvas')}
            >
              <Boxes size={14} /> Distributed Topology
            </button>
            <button
              className={`btn ${activeTab === 'obs' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveTab('obs')}
            >
              <LineChart size={14} /> Observability &amp; PromQL
            </button>
            <button
              className={`btn ${activeTab === 'python' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setActiveTab('python')}
            >
              <Code2 size={14} /> Python Lab
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 10px', background: 'var(--bg-input)', borderRadius: 7, border: '1px solid var(--border-subtle)', fontSize: 11, fontFamily: 'monospace' }}>
            <Activity size={13} color={systemAvail > 99 ? '#22c55e' : '#ef4444'} />
            <span>Avail: <strong style={{ color: systemAvail > 99 ? '#22c55e' : '#ef4444' }}>{systemAvail}%</strong></span>
            <span>•</span>
            <span>p99: <strong style={{ color: systemP99 > 500 ? '#ef4444' : 'var(--text-primary)' }}>{systemP99}ms</strong></span>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Flame size={13} color={stressMultiplier > 1 ? '#f59e0b' : 'var(--text-muted)'} />
            <select
              className="topbar-select"
              value={stressMultiplier}
              onChange={(e) => setStressMultiplier(Number(e.target.value))}
              title="Traffic Load / Stress Multiplier"
            >
              <option value={1}>Load: 1x</option>
              <option value={3}>Load: 3x</option>
              <option value={5}>Load: 5x</option>
              <option value={10}>Load: 10x</option>
            </select>
          </div>

          <button
            className={`btn ${showGlobalLogs ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setShowGlobalLogs((v) => !v)}
            title="Toggle Centralized Multi-Service Ingestion Logs"
          >
            <FileText size={13} color="#f43f5e" /> Global Logs
          </button>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Palette size={13} color="var(--text-muted)" />
            <select
              className="topbar-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeId)}
              title="Switch Theme"
            >
              <option value="slate">Slate</option>
              <option value="light">Light</option>
              <option value="nord">Nord</option>
              <option value="midnight">Midnight</option>
            </select>
          </div>

          <input
            className="topbar-input"
            value={ollamaModel}
            onChange={(e) => setOllamaModel(e.target.value)}
            title="Local Ollama Model Name"
            placeholder="Ollama model"
            style={{ width: 105 }}
          />

          <select
            className="topbar-select"
            value={scenarioId}
            onChange={(e) => loadScenarioTopology(e.target.value as ScenarioId)}
            title="Select Service Topology"
          >
            {Object.values(SCENARIOS).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button className="btn" onClick={() => loadScenarioTopology(scenarioId)} title="Reset to default topology">
            <RotateCcw size={13} /> Reset
          </button>

          {activeTab === 'canvas' && (
            <>
              <label style={{ fontSize: 12, display: 'flex', gap: 4, alignItems: 'center', color: 'var(--text-primary)' }}>
                <input
                  type="checkbox"
                  checked={apiCritical}
                  onChange={(e) => setApiCritical(e.target.checked)}
                />
                Critical
              </label>
              <button className="btn" onClick={clearCanvas} title="Clear board">
                <Trash2 size={13} />
              </button>
              <button className="btn btn-primary" onClick={runValidation}>
                <Play size={13} /> Validate
              </button>
              <select
                className="topbar-select"
                value={aiMode}
                onChange={(e) => setAiMode(e.target.value as 'critique' | 'interview' | 'rca')}
                title="AI Function Mode"
              >
                <option value="critique">AI: Critique</option>
                <option value="interview">AI: Interview Q</option>
                <option value="rca">AI: RCA Draft</option>
              </select>
              <button className="btn" disabled={critiquing} onClick={runAiFunction}>
                <Bot size={13} color="#3b82f6" /> Ask AI
              </button>
              <button className="btn btn-danger" onClick={injectIncident}>
                <ShieldAlert size={13} /> {SCENARIOS[scenarioId].severity}
              </button>
            </>
          )}
        </div>
      </div>

      {activeTab === 'obs' ? (
        <ObservabilityDashboard
          history={telemetryHistory}
          nodes={nodes}
          scenario={SCENARIOS[scenarioId]}
          incidentActive={incident.active && !incident.resolved}
        />
      ) : activeTab === 'python' ? (
        <PythonLab ollamaModel={ollamaModel} />
      ) : (
        <>
          {incident.active && (
            <div className={`alert-banner ${incident.resolved ? 'healthy' : ''}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {incident.resolved ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                <strong>
                  {incident.resolved
                    ? `RESOLVED: ${incident.scenario.name} Restored`
                    : `ALERT: ${incident.scenario.name} Critical | ${incident.scenario.severity}`}
                </strong>
              </div>
              <div>
                Availability: <strong>{systemAvail}%</strong> |
                p99 Latency: <strong>{systemP99}ms</strong> |
                RTO: {incident.scenario.rtoMinutes}m
              </div>
            </div>
          )}

          <div className="workspace">
            <div className="sidebar">
              <input
                className="sidebar-search"
                placeholder="Search components (e.g. Redis, Kafka)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />

              {PALETTE_GROUPS.map((group) => {
                const filtered = group.items.filter(
                  (i) =>
                    i.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    i.sub.toLowerCase().includes(searchTerm.toLowerCase())
                );
                if (filtered.length === 0) return null;

                return (
                  <div key={group.title} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div className="palette-section-title">
                      <span className="palette-dot" style={{ background: group.color }} />
                      {group.title}
                    </div>
                    {filtered.map((item) => (
                      <div
                        key={item.kind}
                        className="palette-item"
                        onClick={() => addNodeFromPalette(item.kind, item.label, item.sub)}
                      >
                        <span>{item.label}</span>
                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>+ Add</span>
                      </div>
                    ))}
                  </div>
                );
              })}

              {issues.length > 0 && (
                <div className="validation-box">
                  <strong>Wiring Check:</strong>
                  {issues.map((iss, idx) => (
                    <div
                      key={idx}
                      style={{
                        marginTop: 6,
                        color: iss.severity === 'error' ? '#ef4444' : '#10b981',
                      }}
                    >
                      • {iss.message}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="canvas-wrap">
              <ReactFlow
                nodes={nodesWithDelete}
                edges={edgesWithDelete}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                deleteKeyCode={['Backspace', 'Delete']}
                onNodeClick={(_, node) => {
                  if (CLI_KINDS.has(String(node.data.kind))) {
                    setAiCritique('');
                    setSelectedNode(node);
                  }
                }}
                fitView
              >
                <Background
                  color={theme === 'light' ? 'rgba(15, 23, 42, 0.16)' : 'rgba(148, 163, 184, 0.18)'}
                  gap={20}
                  size={1.2}
                />
                <Controls />
                <MiniMap
                  nodeColor={(n) => {
                    if (n.data?.faulty) return '#ef4444';
                    const cat = getCategory(String(n.data?.kind));
                    if (cat === 'logging') return '#f43f5e';
                    if (cat === 'network') return '#06b6d4';
                    if (cat === 'data') return '#a855f7';
                    if (cat === 'cicd') return '#f59e0b';
                    if (cat === 'k8s') return '#10b981';
                    return '#3b82f6';
                  }}
                />
              </ReactFlow>

              <div className="canvas-hint">
                <span>Click wire ✕ to delete</span>
                <span>•</span>
                <span>Click ANY node for Playbook &amp; CLI</span>
                <span>•</span>
                <span>Use Load 5x/10x to stress test</span>
              </div>
            </div>

            {selectedNode && (
              <MicroTerminal
                nodeId={selectedNode.id}
                nodeLabel={String(selectedNode.data.label)}
                nodeKind={String(selectedNode.data.kind)}
                ollamaModel={ollamaModel}
                incident={incident}
                onResolveIncident={resolveIncident}
                onClose={() => setSelectedNode(null)}
              />
            )}

            {showGlobalLogs && (
              <GlobalLogStreamDrawer
                logs={centralizedLogs}
                onClear={() => setCentralizedLogs([])}
                onClose={() => setShowGlobalLogs(false)}
              />
            )}

            {aiCritique && !selectedNode && (
              <div className="drawer">
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong><Bot size={15} style={{ verticalAlign: 'middle', marginRight: 6, color: '#3b82f6' }} />Local AI ({aiMode.toUpperCase()})</strong>
                  <button className="btn" onClick={() => setAiCritique('')}>Close</button>
                </div>
                <div style={{ padding: 16, fontSize: 13, lineHeight: 1.65, whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>
                  {aiCritique}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}