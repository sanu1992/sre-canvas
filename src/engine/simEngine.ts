import type { Edge, Node } from '@xyflow/react';

export interface NodeLiveMetrics {
  rps: number;
  p99LatencyMs: number;
  errorRatePct: number;
  cpuPct: number;
  memPct: number;
  connPoolUsed?: number;
  connPoolMax?: number;
  cacheHitPct?: number;
  queueLag?: number;
}

export interface EdgeLiveMetrics {
  rps: number;
  p99LatencyMs: number;
  errorRatePct: number;
  protocol: 'HTTP/2' | 'gRPC' | 'TCP' | 'Kafka' | 'WS' | 'UDP' | 'RESP';
  activeVerbs: string;
}

export interface ScenarioTopology {
  id: string;
  name: string;
  category: string;
  defaultRps: number;
  summary: string;
  nodes: Node[];
  edges: Edge[];
}

export const TOPOLOGIES: Record<string, ScenarioTopology> = {
  payment: {
    id: 'payment',
    name: 'Payment Gateway (FinTech / Stripe-style)',
    category: 'High-Consistency ACID',
    defaultRps: 4500,
    summary: 'Idempotent card capture, fraud check, async settlement queue, and ACID primary DB.',
    nodes: [
      { id: 'client', type: 'sreNode', position: { x: 30, y: 160 }, data: { label: 'Mobile / POS Client', sub: 'TLS 1.3 Card Token', kind: 'customer' } },
      { id: 'waf', type: 'sreNode', position: { x: 260, y: 160 }, data: { label: 'Cloud WAF & DDoS', sub: 'mTLS & Token Inspection', kind: 'waf' } },
      { id: 'gw', type: 'sreNode', position: { x: 500, y: 160 }, data: { label: 'API Gateway', sub: 'Idempotency Key Check', kind: 'gateway' } },
      { id: 'auth-svc', type: 'sreNode', position: { x: 740, y: 60 }, data: { label: 'Fraud & Risk Engine', sub: 'ML scoring < 25ms', kind: 'app' } },
      { id: 'pay-core', type: 'sreNode', position: { x: 740, y: 260 }, data: { label: 'Payment Orchestrator', sub: 'Two-Phase Commit', kind: 'app' } },
      { id: 'redis-idemp', type: 'sreNode', position: { x: 990, y: 60 }, data: { label: 'Redis Idempotency Store', sub: 'TTL 24h • SETNX locks', kind: 'cache' } },
      { id: 'kafka-settle', type: 'sreNode', position: { x: 990, y: 180 }, data: { label: 'Kafka Settle Topic', sub: 'Partition key: merchant_id', kind: 'queue' } },
      { id: 'db-primary', type: 'sreNode', position: { x: 990, y: 320 }, data: { label: 'Postgres Primary (ACID)', sub: 'Ledger table • Conn Pool: 100', kind: 'db' } },
      { id: 'worker-bank', type: 'sreNode', position: { x: 1240, y: 180 }, data: { label: 'Bank Settlement Worker', sub: 'ACH & Visa Direct Batcher', kind: 'app' } },
    ],
    edges: [
      { id: 'e1', source: 'client', target: 'waf', type: 'sreEdge', animated: true },
      { id: 'e2', source: 'waf', target: 'gw', type: 'sreEdge', animated: true },
      { id: 'e3', source: 'gw', target: 'auth-svc', type: 'sreEdge', animated: true },
      { id: 'e4', source: 'gw', target: 'pay-core', type: 'sreEdge', animated: true },
      { id: 'e5', source: 'pay-core', target: 'redis-idemp', type: 'sreEdge', animated: true },
      { id: 'e6', source: 'pay-core', target: 'db-primary', type: 'sreEdge', animated: true },
      { id: 'e7', source: 'pay-core', target: 'kafka-settle', type: 'sreEdge', animated: true },
      { id: 'e8', source: 'kafka-settle', target: 'worker-bank', type: 'sreEdge', animated: true },
    ],
  },

  ecommerce: {
    id: 'ecommerce',
    name: 'E-Commerce Flash Sale (Amazon-style)',
    category: 'Distributed Inventory & Checkout',
    defaultRps: 28000,
    summary: 'Edge caching, cart session state, pessimistic inventory locks, and async order fulfillment.',
    nodes: [
      { id: 'users', type: 'sreNode', position: { x: 20, y: 180 }, data: { label: 'Flash Sale Buyers', sub: '120k Concurrent Browsers', kind: 'customer' } },
      { id: 'cdn', type: 'sreNode', position: { x: 260, y: 180 }, data: { label: 'Cloudflare Edge CDN', sub: '92% Static Asset Offload', kind: 'cdn' } },
      { id: 'alb', type: 'sreNode', position: { x: 490, y: 180 }, data: { label: 'L7 Load Balancer', sub: 'Round Robin / Least Conn', kind: 'lb' } },
      { id: 'cart-svc', type: 'sreNode', position: { x: 730, y: 70 }, data: { label: 'Cart Microservice', sub: 'Stateless Golang Pods', kind: 'app' } },
      { id: 'order-svc', type: 'sreNode', position: { x: 730, y: 280 }, data: { label: 'Checkout & Order Service', sub: 'Transactional Saga Coordinator', kind: 'app' } },
      { id: 'redis-cart', type: 'sreNode', position: { x: 980, y: 70 }, data: { label: 'Redis Cart Cluster', sub: 'In-Memory Key/Value (RAM)', kind: 'cache' } },
      { id: 'kafka-orders', type: 'sreNode', position: { x: 980, y: 200 }, data: { label: 'Kafka (order.placed)', sub: '32 Partitions • Replication 3', kind: 'queue' } },
      { id: 'db-inventory', type: 'sreNode', position: { x: 980, y: 340 }, data: { label: 'Inventory DB (MySQL)', sub: 'Row Locks FOR UPDATE', kind: 'db' } },
      { id: 'notify-svc', type: 'sreNode', position: { x: 1230, y: 200 }, data: { label: 'Fulfillment & Push Worker', sub: 'Async Consumer Fleet', kind: 'app' } },
    ],
    edges: [
      { id: 'e1', source: 'users', target: 'cdn', type: 'sreEdge', animated: true },
      { id: 'e2', source: 'cdn', target: 'alb', type: 'sreEdge', animated: true },
      { id: 'e3', source: 'alb', target: 'cart-svc', type: 'sreEdge', animated: true },
      { id: 'e4', source: 'alb', target: 'order-svc', type: 'sreEdge', animated: true },
      { id: 'e5', source: 'cart-svc', target: 'redis-cart', type: 'sreEdge', animated: true },
      { id: 'e6', source: 'order-svc', target: 'db-inventory', type: 'sreEdge', animated: true },
      { id: 'e7', source: 'order-svc', target: 'kafka-orders', type: 'sreEdge', animated: true },
      { id: 'e8', source: 'kafka-orders', target: 'notify-svc', type: 'sreEdge', animated: true },
    ],
  },

  youtube: {
    id: 'youtube',
    name: 'Video Streaming & Ingestion (YouTube-style)',
    category: 'High-Throughput Media Pipeline',
    defaultRps: 65000,
    summary: 'Global Anycast DNS, CDN chunk caching, parallel transcode workers, and cold Object Storage.',
    nodes: [
      { id: 'viewers', type: 'sreNode', position: { x: 30, y: 160 }, data: { label: 'Global Viewers', sub: 'HLS / DASH 4K Video Streams', kind: 'customer' } },
      { id: 'dns-anycast', type: 'sreNode', position: { x: 260, y: 160 }, data: { label: 'Geo-DNS & Anycast', sub: 'Latency-based PoP Routing', kind: 'dns' } },
      { id: 'cdn-pop', type: 'sreNode', position: { x: 490, y: 160 }, data: { label: 'Edge CDN Edge PoPs', sub: '98% Video Byte Cache Hit', kind: 'cdn' } },
      { id: 'api-meta', type: 'sreNode', position: { x: 740, y: 60 }, data: { label: 'Metadata & Search API', sub: 'Video info, comments & likes', kind: 'app' } },
      { id: 'transcoder', type: 'sreNode', position: { x: 740, y: 270 }, data: { label: 'Transcoder Workers', sub: 'FFmpeg GPU Pool (1080p/4K)', kind: 'app' } },
      { id: 'redis-meta', type: 'sreNode', position: { x: 990, y: 60 }, data: { label: 'Redis Video Cache', sub: 'Hot video metadata (p99 1.2ms)', kind: 'cache' } },
      { id: 's3-chunks', type: 'sreNode', position: { x: 990, y: 270 }, data: { label: 'Object Store (S3/MinIO)', sub: 'Video TS Segments & Master MP4', kind: 'storage' } },
      { id: 'db-meta', type: 'sreNode', position: { x: 1230, y: 60 }, data: { label: 'Metadata Postgres Shards', sub: 'Read Replicas (Read:Write 95:5)', kind: 'db' } },
    ],
    edges: [
      { id: 'e1', source: 'viewers', target: 'dns-anycast', type: 'sreEdge', animated: true },
      { id: 'e2', source: 'dns-anycast', target: 'cdn-pop', type: 'sreEdge', animated: true },
      { id: 'e3', source: 'cdn-pop', target: 'api-meta', type: 'sreEdge', animated: true },
      { id: 'e4', source: 'cdn-pop', target: 's3-chunks', type: 'sreEdge', animated: true },
      { id: 'e5', source: 'api-meta', target: 'redis-meta', type: 'sreEdge', animated: true },
      { id: 'e6', source: 'redis-meta', target: 'db-meta', type: 'sreEdge', animated: true },
      { id: 'e7', source: 'transcoder', target: 's3-chunks', type: 'sreEdge', animated: true },
    ],
  },

  chat: {
    id: 'chat',
    name: 'Real-Time Chat & Pub/Sub (Slack/WhatsApp)',
    category: 'Persistent Stateful WebSockets',
    defaultRps: 52000,
    summary: 'Long-lived WS connections, Redis Pub/Sub cluster backplane, and LSM-tree Cassandra message log.',
    nodes: [
      { id: 'chat-users', type: 'sreNode', position: { x: 30, y: 170 }, data: { label: 'Chat Clients', sub: 'Long-lived WSS: /ws/v2', kind: 'customer' } },
      { id: 'dns-chat', type: 'sreNode', position: { x: 260, y: 170 }, data: { label: 'Route53 Geoproximity', sub: 'TCP Connection Balancing', kind: 'dns' } },
      { id: 'ws-gw', type: 'sreNode', position: { x: 500, y: 170 }, data: { label: 'WebSocket Gateway Cluster', sub: '250k Conns • Epoll / Netpoll', kind: 'app' } },
      { id: 'redis-pubsub', type: 'sreNode', position: { x: 770, y: 70 }, data: { label: 'Redis Pub/Sub Backplane', sub: 'Channel fan-out router', kind: 'cache' } },
      { id: 'msg-writer', type: 'sreNode', position: { x: 770, y: 280 }, data: { label: 'Message Persist Worker', sub: 'Async batch write buffer', kind: 'app' } },
      { id: 'cassandra', type: 'sreNode', position: { x: 1040, y: 280 }, data: { label: 'ScyllaDB / Cassandra', sub: 'LSM Store • Append-Only Partition', kind: 'db' } },
      { id: 'push-sqs', type: 'sreNode', position: { x: 1040, y: 70 }, data: { label: 'Apple/Android Push SQS', sub: 'Offline Notification Queue', kind: 'queue' } },
    ],
    edges: [
      { id: 'e1', source: 'chat-users', target: 'dns-chat', type: 'sreEdge', animated: true },
      { id: 'e2', source: 'dns-chat', target: 'ws-gw', type: 'sreEdge', animated: true },
      { id: 'e3', source: 'ws-gw', target: 'redis-pubsub', type: 'sreEdge', animated: true },
      { id: 'e4', source: 'ws-gw', target: 'msg-writer', type: 'sreEdge', animated: true },
      { id: 'e5', source: 'msg-writer', target: 'cassandra', type: 'sreEdge', animated: true },
      { id: 'e6', source: 'redis-pubsub', target: 'push-sqs', type: 'sreEdge', animated: true },
    ],
  },

  llm_rag: {
    id: 'llm_rag',
    name: 'Hyperscale LLM Inference & RAG API',
    category: 'Applied AI / GPU Microservices',
    defaultRps: 1800,
    summary: 'Semantic cache, embedding vector retrieval, vLLM continuous batching, and chunk storage.',
    nodes: [
      { id: 'ai-client', type: 'sreNode', position: { x: 30, y: 160 }, data: { label: 'AI App / Copilot SDK', sub: 'POST /v1/chat/completions', kind: 'customer' } },
      { id: 'rate-limit', type: 'sreNode', position: { x: 260, y: 160 }, data: { label: 'Token Bucket WAF', sub: 'RPM & TPM quota enforcement', kind: 'waf' } },
      { id: 'rag-gw', type: 'sreNode', position: { x: 500, y: 160 }, data: { label: 'RAG Orchestrator API', sub: 'Context Assembly & Guardrails', kind: 'gateway' } },
      { id: 'embed-svc', type: 'sreNode', position: { x: 750, y: 60 }, data: { label: 'Embedding Microservice', sub: 'bge-large-en-v1.5 (CPU Fleet)', kind: 'app' } },
      { id: 'vllm-cluster', type: 'sreNode', position: { x: 750, y: 270 }, data: { label: 'vLLM GPU Cluster', sub: 'PagedAttention • Tensor Parallel 4', kind: 'app' } },
      { id: 'semantic-cache', type: 'sreNode', position: { x: 1010, y: 60 }, data: { label: 'Redis Semantic Cache', sub: 'Cosine Similarity Threshold 0.94', kind: 'cache' } },
      { id: 'vector-db', type: 'sreNode', position: { x: 1010, y: 180 }, data: { label: 'Qdrant / Milvus Vector DB', sub: 'HNSW Index • 50M embeddings', kind: 'db' } },
      { id: 'chunk-store', type: 'sreNode', position: { x: 1010, y: 310 }, data: { label: 'Raw Chunk Store (S3)', sub: 'Original Document Markdown', kind: 'storage' } },
    ],
    edges: [
      { id: 'e1', source: 'ai-client', target: 'rate-limit', type: 'sreEdge', animated: true },
      { id: 'e2', source: 'rate-limit', target: 'rag-gw', type: 'sreEdge', animated: true },
      { id: 'e3', source: 'rag-gw', target: 'semantic-cache', type: 'sreEdge', animated: true },
      { id: 'e4', source: 'rag-gw', target: 'embed-svc', type: 'sreEdge', animated: true },
      { id: 'e5', source: 'embed-svc', target: 'vector-db', type: 'sreEdge', animated: true },
      { id: 'e6', source: 'rag-gw', target: 'chunk-store', type: 'sreEdge', animated: true },
      { id: 'e7', source: 'rag-gw', target: 'vllm-cluster', type: 'sreEdge', animated: true },
    ],
  },

  k8s_gitops: {
    id: 'k8s_gitops',
    name: 'Kubernetes GitOps & Service Mesh Cluster',
    category: 'Cloud-Native Delivery & Runtime',
    defaultRps: 14000,
    summary: 'Pull-based ArgoCD reconciliation, Trivy scanning, Istio Ingress, and KEDA horizontal auto-scaling.',
    nodes: [
      { id: 'git-repo', type: 'sreNode', position: { x: 30, y: 50 }, data: { label: 'Git Repo (Manifests)', sub: 'GitHub Enterprise • Signed commits', kind: 'git_repo' } },
      { id: 'ci-runner', type: 'sreNode', position: { x: 30, y: 170 }, data: { label: 'CI Pipeline (Actions)', sub: 'Unit tests & Helm package', kind: 'ci_runner' } },
      { id: 'trivy-scan', type: 'sreNode', position: { x: 30, y: 290 }, data: { label: 'Trivy / Cosign', sub: 'CVE blocking & image sign', kind: 'sec_scan' } },
      { id: 'harbor-reg', type: 'sreNode', position: { x: 30, y: 410 }, data: { label: 'Harbor OCI Registry', sub: 'Vulnerability indexing', kind: 'registry' } },
      { id: 'argocd-ctrl', type: 'sreNode', position: { x: 280, y: 240 }, data: { label: 'ArgoCD Controller', sub: 'Pull reconciler (Interval: 10s)', kind: 'argocd' } },
      { id: 'k8s-users', type: 'sreNode', position: { x: 530, y: 50 }, data: { label: 'Public Traffic', sub: 'HTTPS traffic ingress', kind: 'customer' } },
      { id: 'istio-ing', type: 'sreNode', position: { x: 530, y: 170 }, data: { label: 'Istio Ingress Gateway', sub: 'mTLS & Circuit Breaker', kind: 'k8s_ingress' } },
      { id: 'cluster-svc', type: 'sreNode', position: { x: 530, y: 290 }, data: { label: 'ClusterIP Service', sub: 'Kube-proxy IPVS :8080', kind: 'k8s_svc' } },
      { id: 'k8s-deploy', type: 'sreNode', position: { x: 530, y: 410 }, data: { label: 'Deployment Pods (x12)', sub: 'App Containers (v2.3)', kind: 'k8s_pod' } },
      { id: 'keda-hpa', type: 'sreNode', position: { x: 790, y: 410 }, data: { label: 'KEDA / HPA Autoscaler', sub: 'Scales 3 -> 30 on CPU/RPS', kind: 'k8s_hpa' } },
    ],
    edges: [
      { id: 'e1', source: 'git-repo', target: 'ci-runner', type: 'sreEdge', animated: true },
      { id: 'e2', source: 'ci-runner', target: 'trivy-scan', type: 'sreEdge', animated: true },
      { id: 'e3', source: 'trivy-scan', target: 'harbor-reg', type: 'sreEdge', animated: true },
      { id: 'e4', source: 'git-repo', target: 'argocd-ctrl', type: 'sreEdge', animated: true },
      { id: 'e5', source: 'harbor-reg', target: 'k8s-deploy', type: 'sreEdge', animated: true },
      { id: 'e6', source: 'argocd-ctrl', target: 'k8s-deploy', type: 'sreEdge', animated: true },
      { id: 'e7', source: 'k8s-users', target: 'istio-ing', type: 'sreEdge', animated: true },
      { id: 'e8', source: 'istio-ing', target: 'cluster-svc', type: 'sreEdge', animated: true },
      { id: 'e9', source: 'cluster-svc', target: 'k8s-deploy', type: 'sreEdge', animated: true },
      { id: 'e10', source: 'keda-hpa', target: 'k8s-deploy', type: 'sreEdge' },
    ],
  },

  webcrawler: {
    id: 'webcrawler',
    name: 'Hyperscale Web Crawler (Googlebot-style)',
    category: 'Distributed High-Throughput Ingestion',
    defaultRps: 85000,
    summary: 'URL Frontier prioritization, asynchronous DNS resolver, robots politeness cache, HTML extraction, and SimHash dedup.',
    nodes: [
      { id: 'seed-gen', type: 'sreNode', position: { x: 30, y: 80 }, data: { label: 'Seed URL Injector', sub: 'Sitemaps & Fresh RSS Feeds', kind: 'customer' } },
      { id: 'url-frontier', type: 'sreNode', position: { x: 280, y: 190 }, data: { label: 'URL Frontier (Kafka/Queue)', sub: 'Politeness & Host Priority', kind: 'queue' } },
      { id: 'dns-resolver', type: 'sreNode', position: { x: 540, y: 50 }, data: { label: 'Async DNS Cache & Resolver', sub: 'Custom UDP/DoH • 500k QPS', kind: 'dns' } },
      { id: 'robots-cache', type: 'sreNode', position: { x: 540, y: 190 }, data: { label: 'Robots.txt & Politeness', sub: 'Redis Cluster (TTL 24h)', kind: 'cache' } },
      { id: 'fetcher-fleet', type: 'sreNode', position: { x: 540, y: 330 }, data: { label: 'Fetcher Fleet (Go/Rust)', sub: 'HTTP/2 Async Workers (Click CLI)', kind: 'app' } },
      { id: 'parser-svc', type: 'sreNode', position: { x: 800, y: 260 }, data: { label: 'HTML Parser & Extractor', sub: 'DOM & Canonical Normalizer', kind: 'app' } },
      { id: 'dedup-db', type: 'sreNode', position: { x: 1060, y: 150 }, data: { label: 'Content Dedup DB (Bigtable)', sub: '64-bit SimHash Fingerprints', kind: 'db' } },
      { id: 'warc-storage', type: 'sreNode', position: { x: 1060, y: 350 }, data: { label: 'Raw WARC Store (S3)', sub: 'Gzip HTML & Document Chunks', kind: 'storage' } },
    ],
    edges: [
      { id: 'ce1', source: 'seed-gen', target: 'url-frontier', type: 'sreEdge', animated: true },
      { id: 'ce2', source: 'url-frontier', target: 'fetcher-fleet', type: 'sreEdge', animated: true },
      { id: 'ce3', source: 'fetcher-fleet', target: 'dns-resolver', type: 'sreEdge', animated: true },
      { id: 'ce4', source: 'fetcher-fleet', target: 'robots-cache', type: 'sreEdge', animated: true },
      { id: 'ce5', source: 'fetcher-fleet', target: 'parser-svc', type: 'sreEdge', animated: true },
      { id: 'ce6', source: 'parser-svc', target: 'dedup-db', type: 'sreEdge', animated: true },
      { id: 'ce7', source: 'parser-svc', target: 'warc-storage', type: 'sreEdge', animated: true },
      { id: 'ce8', source: 'parser-svc', target: 'url-frontier', type: 'sreEdge', animated: true },
    ],
  },
};

// Cascading Distributed Simulation Tick
export function tickSimulation(
  nodes: Node[],
  edges: Edge[],
  faultyNodeId: string | null,
  activeFault: string,
  baseRps: number
): {
  nodeMetrics: Record<string, NodeLiveMetrics>;
  edgeMetrics: Record<string, EdgeLiveMetrics>;
  systemAvailability: number;
  systemP99: number;
} {
  const nodeMetrics: Record<string, NodeLiveMetrics> = {};
  const edgeMetrics: Record<string, EdgeLiveMetrics> = {};

  const isDegraded = Boolean(faultyNodeId && activeFault !== 'NONE');
  const jitter = (Math.random() - 0.5) * 0.08;

  // 1. Compute node telemetry with cascading math
  for (const n of nodes) {
    const isTarget = n.id === faultyNodeId && isDegraded;
    let rps = Math.round(baseRps * (0.8 + Math.random() * 0.4));
    let p99 = Math.round(14 + Math.random() * 12);
    let errRate = Number((Math.random() * 0.05).toFixed(2));
    let cpu = Math.round(28 + Math.random() * 18);
    let mem = Math.round(42 + Math.random() * 12);
    let connPoolUsed = 18;
    const connPoolMax = 100;
    let cacheHitPct = 94;
    let queueLag = 12;

    if (n.data.kind === 'cache') {
      cacheHitPct = isTarget ? 2.1 : 94.8;
      if (isTarget) {
        p99 = 420;
        errRate = 24.5;
        mem = 98;
      }
    }

    if (n.data.kind === 'db') {
      connPoolUsed = isTarget ? 98 : 24;
      if (isTarget || activeFault === 'DB_POOL') {
        p99 = 2850;
        errRate = 42.0;
        cpu = 96;
        connPoolUsed = 99;
      }
    }

    if (n.data.kind === 'queue') {
      queueLag = isTarget ? 48200 : 18;
      if (isTarget) {
        p99 = 940;
        errRate = 18.2;
      }
    }

    if (n.data.kind === 'dns' && isTarget) {
      p99 = 1600;
      errRate = 38.0;
    }

    if (n.data.kind === 'app' || n.data.kind === 'k8s_pod') {
      if (isTarget) {
        if (activeFault === 'CPU_RUNAWAY') {
          cpu = 99;
          p99 = 3800;
          errRate = 34.0;
        } else if (activeFault === 'MEM_LEAK') {
          mem = 97;
          p99 = 2400;
          errRate = 28.5;
        } else if (activeFault === 'FD_EXHAUSTION') {
          errRate = 58.2;
          p99 = 1950;
          cpu = 88;
        } else if (activeFault === 'CRASHLOOP' || activeFault === 'IMAGE_PULL') {
          errRate = 89.0;
          p99 = 5200;
          rps = 0;
        }
      }
    }

    // Cascading upstream effect
    if (activeFault === 'DB_POOL' && (n.data.kind === 'app' || n.data.kind === 'gateway')) {
      p99 = Math.max(p99, 1850);
      errRate = Math.max(errRate, 26.4);
      cpu = Math.min(100, cpu + 35);
    }

    if (activeFault === 'FD_EXHAUSTION' && n.id === 'url-frontier') {
      queueLag = 145000; // Backpressure on Frontier when fetcher pool is choked
      p99 = 1200;
    }

    nodeMetrics[n.id] = {
      rps,
      p99LatencyMs: p99,
      errorRatePct: errRate,
      cpuPct: cpu,
      memPct: mem,
      connPoolUsed,
      connPoolMax,
      cacheHitPct,
      queueLag,
    };
  }

  // 2. Compute live edge throughput and protocols
  for (const e of edges) {
    const srcMetrics = nodeMetrics[e.source];
    const tgtMetrics = nodeMetrics[e.target];
    const flowRps = srcMetrics ? Math.round(srcMetrics.rps * (0.95 + jitter)) : baseRps;
    const latency = tgtMetrics ? tgtMetrics.p99LatencyMs : 12;
    const err = tgtMetrics ? tgtMetrics.errorRatePct : 0.01;

    let proto: EdgeLiveMetrics['protocol'] = 'HTTP/2';
    let verbs = 'GET 70% | POST 30%';

    const tgtNode = nodes.find((n) => n.id === e.target);
    const tgtKind = tgtNode?.data.kind;

    if (tgtKind === 'db') {
      proto = 'TCP';
      verbs = 'SQL / Bigtable Mutation';
    } else if (tgtKind === 'queue') {
      proto = 'Kafka';
      verbs = 'PRODUCE url_frontier.batch';
    } else if (tgtKind === 'dns') {
      proto = 'UDP';
      verbs = 'DNS A/AAAA (DoH/UDP :53)';
    } else if (tgtKind === 'cache') {
      proto = 'RESP';
      verbs = 'GET robots:<host> (TTL 24h)';
    } else if (tgtKind === 'k8s_svc' || tgtKind === 'k8s_pod' || tgtNode?.id === 'parser-svc') {
      proto = 'gRPC';
      verbs = 'h2c RPC Stream (HTML Chunk)';
    } else if (e.source === 'chat-users' || tgtKind === 'ws-gw') {
      proto = 'WS';
      verbs = '101 Switching Protocols';
    }

    edgeMetrics[e.id] = {
      rps: flowRps,
      p99LatencyMs: latency,
      errorRatePct: err,
      protocol: proto,
      activeVerbs: verbs,
    };
  }

  // 3. System-wide summary
  const allNodes = Object.values(nodeMetrics);
  const avgErr = allNodes.length ? allNodes.reduce((s, m) => s + m.errorRatePct, 0) / allNodes.length : 0;
  const maxP99 = allNodes.length ? Math.max(...allNodes.map((m) => m.p99LatencyMs)) : 14;
  const systemAvailability = Number(Math.max(40, 100 - avgErr * 2.2).toFixed(2));

  return {
    nodeMetrics,
    edgeMetrics,
    systemAvailability: isDegraded ? systemAvailability : 99.98,
    systemP99: isDegraded ? maxP99 : 18,
  };
}