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
  type Edge,
  type Node,
} from '@xyflow/react';
import {
  AlertTriangle,
  Bot,
  Boxes,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  GitBranch,
  Globe,
  Palette,
  Play,
  Server,
  ShieldAlert,
  Sparkles,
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
import { askOllama } from './engine/ollamaClient';
import { MicroTerminal } from './components/MicroTerminal';
import { PythonLab } from './components/PythonLab';

type ThemeId = 'light' | 'slate' | 'nord' | 'midnight';
type NodeCategory = 'network' | 'compute' | 'data' | 'cicd' | 'k8s';

interface SreNodeData {
  label: string;
  sub?: string;
  kind: string;
  faulty?: boolean;
  healthy?: boolean;
  onDelete?: (id: string) => void;
}

const CLI_KINDS = new Set([
  'app',
  'mail',
  'cache',
  'db',
  'lb',
  'k8s_pod',
  'argocd',
  'ci_runner',
  'k8s_ingress',
]);

function getCategory(kind: string): NodeCategory {
  if (['customer', 'dns', 'cdn', 'waf', 'lb', 'gateway'].includes(kind)) return 'network';
  if (['cache', 'queue', 'db', 'storage'].includes(kind)) return 'data';
  if (['git_repo', 'ci_runner', 'sec_scan', 'registry', 'argocd'].includes(kind)) return 'cicd';
  if (['k8s_ingress', 'k8s_svc', 'k8s_pod', 'k8s_hpa'].includes(kind)) return 'k8s';
  return 'compute';
}

function CategoryIcon({ cat }: { cat: NodeCategory }) {
  if (cat === 'network') return <Globe size={13} color="#06b6d4" />;
  if (cat === 'data') return <Database size={13} color="#a855f7" />;
  if (cat === 'cicd') return <GitBranch size={13} color="#f59e0b" />;
  if (cat === 'k8s') return <Boxes size={13} color="#10b981" />;
  return <Cpu size={13} color="#3b82f6" />;
}

function SreNode({ id, data }: { id: string; data: SreNodeData }) {
  const cat = getCategory(data.kind);
  const isCli = CLI_KINDS.has(data.kind);
  const stateCls = data.faulty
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
      </div>
      {data.sub && (
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{data.sub}</div>
      )}
      {isCli && (
        <div className="node-cli-pill">
          <Terminal size={9} style={{ verticalAlign: 'middle', marginRight: 3 }} />
          Click for CLI
        </div>
      )}
      <Handle type="source" position={Position.Bottom} style={{ background: '#64748b' }} />
    </div>
  );
}

const nodeTypes = { sreNode: SreNode };

const PALETTE_GROUPS: {
  title: string;
  color: string;
  items: { kind: string; label: string; sub: string }[];
}[] = [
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
      { kind: 'db', label: 'Primary Database', sub: 'Postgres / Vector DB' },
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

const initialNodes: Node[] = [
  { id: 'cust', type: 'sreNode', position: { x: 260, y: 20 }, data: { label: 'Customer', sub: 'HTTPS Client', kind: 'customer' } },
  { id: 'dns', type: 'sreNode', position: { x: 260, y: 115 }, data: { label: 'DNS', sub: 'Route53 / CoreDNS', kind: 'dns' } },
  { id: 'lb', type: 'sreNode', position: { x: 260, y: 215 }, data: { label: 'Load Balancer', sub: 'L7 Reverse Proxy', kind: 'lb' } },
  { id: 'app-1', type: 'sreNode', position: { x: 100, y: 340 }, data: { label: 'Instance 01', sub: 'App :8080', kind: 'app' } },
  { id: 'app-2', type: 'sreNode', position: { x: 420, y: 340 }, data: { label: 'Instance 02', sub: 'App :8080', kind: 'app' } },
  { id: 'db', type: 'sreNode', position: { x: 260, y: 475 }, data: { label: 'Backend Services', sub: 'Primary DB / Storage', kind: 'db' } },
];

const initialEdges: Edge[] = [
  { id: 'e1', source: 'cust', target: 'dns', animated: true },
  { id: 'e2', source: 'dns', target: 'lb', animated: true },
  { id: 'e3', source: 'lb', target: 'app-1', animated: true },
  { id: 'e4', source: 'lb', target: 'app-2', animated: true },
  { id: 'e5', source: 'app-1', target: 'db' },
  { id: 'e6', source: 'app-2', target: 'db' },
];

const K8S_GITOPS_NODES: Node[] = [
  { id: 'git', type: 'sreNode', position: { x: 30, y: 25 }, data: { label: 'Git Repo', sub: 'Source + Helm/YAML', kind: 'git_repo' } },
  { id: 'ci', type: 'sreNode', position: { x: 30, y: 135 }, data: { label: 'CI Runner', sub: 'Build & Test', kind: 'ci_runner' } },
  { id: 'trivy', type: 'sreNode', position: { x: 30, y: 255 }, data: { label: 'Trivy Scanner', sub: 'CVE & Image Sign', kind: 'sec_scan' } },
  { id: 'reg', type: 'sreNode', position: { x: 30, y: 365 }, data: { label: 'Docker Registry', sub: 'OCI Images', kind: 'registry' } },
  { id: 'argo', type: 'sreNode', position: { x: 270, y: 235 }, data: { label: 'ArgoCD', sub: 'GitOps Pull Sync', kind: 'argocd' } },
  { id: 'cust', type: 'sreNode', position: { x: 520, y: 25 }, data: { label: 'Customer', sub: 'HTTPS Traffic', kind: 'customer' } },
  { id: 'ing', type: 'sreNode', position: { x: 520, y: 135 }, data: { label: 'K8s Ingress', sub: 'TLS & Routing', kind: 'k8s_ingress' } },
  { id: 'svc', type: 'sreNode', position: { x: 520, y: 255 }, data: { label: 'K8s Service', sub: 'ClusterIP :8080', kind: 'k8s_svc' } },
  { id: 'pod', type: 'sreNode', position: { x: 520, y: 365 }, data: { label: 'K8s Deployment', sub: '3x Replicas', kind: 'k8s_pod' } },
  { id: 'hpa', type: 'sreNode', position: { x: 740, y: 365 }, data: { label: 'HPA / KEDA', sub: 'Auto-Scale Pods', kind: 'k8s_hpa' } },
];

const K8S_GITOPS_EDGES: Edge[] = [
  { id: 'ke1', source: 'git', target: 'ci', animated: true },
  { id: 'ke2', source: 'ci', target: 'trivy', animated: true },
  { id: 'ke3', source: 'trivy', target: 'reg', animated: true },
  { id: 'ke4', source: 'git', target: 'argo', animated: true },
  { id: 'ke5', source: 'reg', target: 'pod', animated: true },
  { id: 'ke6', source: 'argo', target: 'pod', animated: true },
  { id: 'ke7', source: 'cust', target: 'ing', animated: true },
  { id: 'ke8', source: 'ing', target: 'svc', animated: true },
  { id: 'ke9', source: 'svc', target: 'pod', animated: true },
  { id: 'ke10', source: 'hpa', target: 'pod' },
];

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('sre-canvas-theme') as ThemeId | null;
    return saved || 'slate';
  });
  const [activeTab, setActiveTab] = useState<'canvas' | 'python'>('canvas');
  const [ollamaModel, setOllamaModel] = useState<string>('qwen3-vl-16k');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('payment');
  const [searchTerm, setSearchTerm] = useState('');
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [apiCritical, setApiCritical] = useState(true);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [aiCritique, setAiCritique] = useState<string>('');
  const [critiquing, setCritiquing] = useState(false);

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

  const deleteNodeById = useCallback(
    (id: string) => {
      setNodes((nds) => nds.filter((n) => n.id !== id));
      setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
      setSelectedNode((prev) => (prev?.id === id ? null : prev));
    },
    [setNodes, setEdges]
  );

  const nodesWithDelete: Node[] = nodes.map((n) => ({
    ...n,
    data: { ...n.data, onDelete: deleteNodeById },
  }));

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true }, eds)),
    [setEdges]
  );

  const addNodeFromPalette = (kind: string, label: string, sub: string) => {
    const id = `${kind}-${Date.now().toString().slice(-4)}`;
    setNodes((nds) => [
      ...nds,
      {
        id,
        type: 'sreNode',
        position: { x: 180 + Math.random() * 140, y: 120 + Math.random() * 160 },
        data: { label, sub, kind },
      },
    ]);
  };

  const loadK8sTemplate = () => {
    setScenarioId('k8s_gitops');
    setNodes(K8S_GITOPS_NODES);
    setEdges(K8S_GITOPS_EDGES);
    setIssues([]);
    setSelectedNode(null);
    setAiCritique('');
    setIncident({
      active: false,
      resolved: false,
      scenario: SCENARIOS.k8s_gitops,
      faultyNodeId: null,
    });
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

  const critiqueDesign = async () => {
    setSelectedNode(null);
    setCritiquing(true);
    setAiCritique(`Asking local Ollama (${ollamaModel}) to critique your ${SCENARIOS[scenarioId].name} architecture...`);

    const summary = {
      service: SCENARIOS[scenarioId].name,
      apiCritical,
      nodes: nodes.map((n) => ({ id: n.id, label: n.data.label, kind: n.data.kind })),
      edges: edges.map((e) => `${e.source} -> ${e.target}`),
    };

    const prompt = `You are a Principal SRE / System Design interviewer at Google/Amazon.
Critique this candidate's HLD/Kubernetes architecture for "${summary.service}" (Critical Availability: ${apiCritical}).
Give:
1. Score out of 10
2. Top 2 Single Points of Failure, GitOps risks, or scaling bottlenecks
3. One concrete architectural improvement

Architecture JSON:
${JSON.stringify(summary, null, 2)}`;

    const reply = await askOllama(prompt, ollamaModel);
    setAiCritique(reply);
    setCritiquing(false);
  };

  const injectIncident = () => {
    const cfg = SCENARIOS[scenarioId];
    const target =
      nodes.find((n) => n.data.kind === cfg.targetKind) ||
      nodes.find((n) => n.data.kind === 'k8s_pod' || n.data.kind === 'app') ||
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
              <Boxes size={14} /> HLD &amp; K8s Lab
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
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Palette size={13} color="var(--text-muted)" />
            <select
              className="topbar-select"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeId)}
              title="Switch Theme"
            >
              <option value="light">Light</option>
              <option value="slate">Slate</option>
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

          {activeTab === 'canvas' && (
            <>
              <select
                className="topbar-select"
                value={scenarioId}
                onChange={(e) => setScenarioId(e.target.value as ScenarioId)}
              >
                {Object.values(SCENARIOS).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button className="btn" onClick={loadK8sTemplate} title="Load full CI/CD + ArgoCD + K8s template">
                <Sparkles size={13} color="#10b981" /> K8s GitOps
              </button>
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
              <button className="btn" disabled={critiquing} onClick={critiqueDesign}>
                <Bot size={13} color="#3b82f6" /> AI
              </button>
              <button className="btn btn-danger" onClick={injectIncident}>
                <ShieldAlert size={13} /> {SCENARIOS[scenarioId].severity}
              </button>
            </>
          )}
        </div>
      </div>

      {activeTab === 'python' ? (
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
                Availability: <strong>{incident.resolved ? '99.95%' : `${incident.scenario.availability}%`}</strong> |
                Errors: <strong>{incident.resolved ? '0.05%' : `${incident.scenario.httpErrors}%`}</strong> |
                RTO: {incident.scenario.rtoMinutes}m
              </div>
            </div>
          )}

          <div className="workspace">
            <div className="sidebar">
              <input
                className="sidebar-search"
                placeholder="Search components (e.g. Redis, Argo)..."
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
                edges={edges}
                nodeTypes={nodeTypes}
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
                    if (cat === 'network') return '#06b6d4';
                    if (cat === 'data') return '#a855f7';
                    if (cat === 'cicd') return '#f59e0b';
                    if (cat === 'k8s') return '#10b981';
                    return '#3b82f6';
                  }}
                />
              </ReactFlow>

              <div className="canvas-hint">
                <span>Drag handles to wire</span>
                <span>•</span>
                <span>Click CLI nodes for SSH / kubectl</span>
                <span>•</span>
                <span>Select &amp; press Delete to remove</span>
              </div>
            </div>

            {selectedNode && (
              <MicroTerminal
                nodeId={selectedNode.id}
                nodeLabel={String(selectedNode.data.label)}
                incident={incident}
                onResolveIncident={resolveIncident}
                onClose={() => setSelectedNode(null)}
              />
            )}

            {aiCritique && !selectedNode && (
              <div className="drawer">
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong><Bot size={15} style={{ verticalAlign: 'middle', marginRight: 6, color: '#3b82f6' }} />AI Interviewer Critique</strong>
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