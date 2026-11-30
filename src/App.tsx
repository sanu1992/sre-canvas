import { useCallback, useState } from 'react';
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
  Play,
  Server,
  ShieldAlert,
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

interface SreNodeData {
  label: string;
  sub?: string;
  kind: string;
  faulty?: boolean;
  healthy?: boolean;
  onDelete?: (id: string) => void;
}

function SreNode({ id, data }: { id: string; data: SreNodeData }) {
  const cls = data.faulty
    ? 'sre-node critical-fault'
    : data.healthy
      ? 'sre-node healthy-node'
      : 'sre-node';

  return (
    <div className={cls} style={{ position: 'relative' }}>
      <Handle type="target" position={Position.Top} />
      <button
        title="Delete node"
        onClick={(e) => {
          e.stopPropagation();
          data.onDelete?.(id);
        }}
        style={{
          position: 'absolute',
          top: 4,
          right: 4,
          background: 'transparent',
          border: 'none',
          color: '#94a3b8',
          cursor: 'pointer',
          padding: 2,
          lineHeight: 1,
        }}
      >
        <X size={13} />
      </button>
      <div style={{ fontWeight: 700, paddingRight: 14 }}>{data.label}</div>
      {data.sub && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{data.sub}</div>}
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

const nodeTypes = { sreNode: SreNode };

const PALETTE = [
  { kind: 'customer', label: 'Customer / Client', sub: 'Browser / Mobile' },
  { kind: 'dns', label: 'DNS', sub: 'Route53 / CoreDNS' },
  { kind: 'cdn', label: 'CDN', sub: 'Edge Cache' },
  { kind: 'waf', label: 'WAF / Rate Limiter', sub: 'DDoS & Throttling' },
  { kind: 'lb', label: 'Load Balancer', sub: 'Nginx / HAProxy' },
  { kind: 'gateway', label: 'API Gateway', sub: 'Auth & Routing' },
  { kind: 'app', label: 'App Instance', sub: 'Port 8080 (Click to SSH)' },
  { kind: 'mail', label: 'Mail Server', sub: 'SMTP/IMAP (Click to SSH)' },
  { kind: 'cache', label: 'Redis Cache', sub: 'In-Memory (Click to SSH)' },
  { kind: 'queue', label: 'Message Queue', sub: 'Kafka / RabbitMQ' },
  { kind: 'db', label: 'Primary Database', sub: 'Postgres / Vector DB' },
  { kind: 'storage', label: 'Object Storage', sub: 'S3 / MinIO' },
  { kind: 'git_repo', label: 'Git Repo', sub: 'App & GitOps Manifests' },
  { kind: 'ci_runner', label: 'CI Runner', sub: 'GitHub Actions / GitLab' },
  { kind: 'sec_scan', label: 'Security Scanner', sub: 'Trivy / SAST / SBOM' },
  { kind: 'registry', label: 'Container Registry', sub: 'Docker / GHCR / ECR' },
  { kind: 'argocd', label: 'ArgoCD', sub: 'GitOps Pull (Click CLI)' },
  { kind: 'k8s_ingress', label: 'K8s Ingress', sub: 'NGINX / Gateway API' },
  { kind: 'k8s_svc', label: 'K8s Service', sub: 'ClusterIP / LoadBalancer' },
  { kind: 'k8s_pod', label: 'K8s Deployment', sub: 'Pods (Click kubectl)' },
  { kind: 'k8s_hpa', label: 'K8s HPA / KEDA', sub: 'Autoscaler' },
];

const initialNodes: Node[] = [
  { id: 'cust', type: 'sreNode', position: { x: 250, y: 20 }, data: { label: 'Customer', kind: 'customer' } },
  { id: 'dns', type: 'sreNode', position: { x: 250, y: 110 }, data: { label: 'DNS', sub: 'Route53 / CoreDNS', kind: 'dns' } },
  { id: 'lb', type: 'sreNode', position: { x: 250, y: 200 }, data: { label: 'Load Balancer', sub: 'L7 Reverse Proxy', kind: 'lb' } },
  { id: 'app-1', type: 'sreNode', position: { x: 110, y: 310 }, data: { label: 'Instance 01', sub: 'App :8080 (Click to SSH)', kind: 'app' } },
  { id: 'app-2', type: 'sreNode', position: { x: 390, y: 310 }, data: { label: 'Instance 02', sub: 'App :8080 (Click to SSH)', kind: 'app' } },
  { id: 'db', type: 'sreNode', position: { x: 250, y: 430 }, data: { label: 'Backend Services', sub: 'DB / Storage / API', kind: 'db' } },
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
  { id: 'git', type: 'sreNode', position: { x: 40, y: 30 }, data: { label: 'Git Repo', sub: 'Source + Helm/YAML', kind: 'git_repo' } },
  { id: 'ci', type: 'sreNode', position: { x: 40, y: 125 }, data: { label: 'CI Runner', sub: 'Build & Test', kind: 'ci_runner' } },
  { id: 'trivy', type: 'sreNode', position: { x: 40, y: 220 }, data: { label: 'Trivy Scanner', sub: 'CVE & Image Sign', kind: 'sec_scan' } },
  { id: 'reg', type: 'sreNode', position: { x: 40, y: 315 }, data: { label: 'Docker Registry', sub: 'OCI Images', kind: 'registry' } },
  { id: 'argo', type: 'sreNode', position: { x: 260, y: 220 }, data: { label: 'ArgoCD', sub: 'GitOps Pull (Click CLI)', kind: 'argocd' } },
  { id: 'cust', type: 'sreNode', position: { x: 490, y: 30 }, data: { label: 'Customer', sub: 'HTTPS Traffic', kind: 'customer' } },
  { id: 'ing', type: 'sreNode', position: { x: 490, y: 125 }, data: { label: 'K8s Ingress', sub: 'TLS & Routing', kind: 'k8s_ingress' } },
  { id: 'svc', type: 'sreNode', position: { x: 490, y: 220 }, data: { label: 'K8s Service', sub: 'ClusterIP :8080', kind: 'k8s_svc' } },
  { id: 'pod', type: 'sreNode', position: { x: 490, y: 315 }, data: { label: 'K8s Deployment', sub: '3x Pods (Click kubectl)', kind: 'k8s_pod' } },
  { id: 'hpa', type: 'sreNode', position: { x: 700, y: 315 }, data: { label: 'HPA / KEDA', sub: 'Auto-Scale Pods', kind: 'k8s_hpa' } },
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
  const [activeTab, setActiveTab] = useState<'canvas' | 'python'>('canvas');
  const [ollamaModel, setOllamaModel] = useState<string>('qwen3-vl-16k');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('payment');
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
          <Server size={18} color="#60a5fa" />
          SRE-Canvas
          <div style={{ display: 'flex', gap: 6, marginLeft: 10 }}>
            <button
              className={`btn ${activeTab === 'canvas' ? 'btn-primary' : ''}`}
              onClick={() => setActiveTab('canvas')}
            >
              <Server size={14} /> HLD &amp; K8s
            </button>
            <button
              className={`btn ${activeTab === 'python' ? 'btn-primary' : ''}`}
              onClick={() => setActiveTab('python')}
            >
              <Code2 size={14} /> Python Lab
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input
            value={ollamaModel}
            onChange={(e) => setOllamaModel(e.target.value)}
            title="Local Ollama Model Name"
            placeholder="Ollama model"
            style={{
              width: 115,
              background: '#0f172a',
              color: '#93c5fd',
              border: '1px solid #374151',
              borderRadius: 6,
              padding: '5px 7px',
              fontSize: 12,
            }}
          />

          {activeTab === 'canvas' && (
            <>
              <select
                value={scenarioId}
                onChange={(e) => setScenarioId(e.target.value as ScenarioId)}
                style={{
                  background: '#1f2937',
                  color: '#f3f4f6',
                  border: '1px solid #374151',
                  borderRadius: 6,
                  padding: '5px 7px',
                  fontSize: 12,
                }}
              >
                {Object.values(SCENARIOS).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button className="btn" onClick={loadK8sTemplate} title="Load full CI/CD + ArgoCD + K8s template">
                <Boxes size={13} /> K8s GitOps
              </button>
              <label style={{ fontSize: 12, display: 'flex', gap: 4, alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={apiCritical}
                  onChange={(e) => setApiCritical(e.target.checked)}
                />
                Critical
              </label>
              <button className="btn" onClick={clearCanvas}>
                <Trash2 size={13} /> Clear
              </button>
              <button className="btn btn-primary" onClick={runValidation}>
                <Play size={13} /> Validate
              </button>
              <button className="btn" disabled={critiquing} onClick={critiqueDesign}>
                <Bot size={13} /> AI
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
              <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8' }}>ADD COMPONENTS</div>
              {PALETTE.map((item) => (
                <div
                  key={item.kind}
                  className="palette-item"
                  onClick={() => addNodeFromPalette(item.kind, item.label, item.sub)}
                >
                  + {item.label}
                </div>
              ))}

              {issues.length > 0 && (
                <div className="validation-box">
                  <strong>Wiring Check:</strong>
                  {issues.map((iss, idx) => (
                    <div
                      key={idx}
                      style={{
                        marginTop: 6,
                        color: iss.severity === 'error' ? '#f87171' : '#4ade80',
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
                  const cliKinds = new Set(['app', 'mail', 'cache', 'db', 'lb', 'k8s_pod', 'argocd', 'ci_runner', 'k8s_ingress']);
                  if (cliKinds.has(String(node.data.kind))) {
                    setAiCritique('');
                    setSelectedNode(node);
                  }
                }}
                fitView
              >
                <Background color="#1e293b" gap={18} />
                <Controls />
                <MiniMap />
              </ReactFlow>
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
                <div style={{ padding: '12px 16px', borderBottom: '1px solid #1f2937', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong><Bot size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />AI Interviewer Critique</strong>
                  <button className="btn" onClick={() => setAiCritique('')}>Close</button>
                </div>
                <div style={{ padding: 16, fontSize: 13, lineHeight: 1.6, whiteSpace: 'pre-wrap', color: '#e2e8f0' }}>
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