import type { Edge, Node } from '@xyflow/react';

export interface NodeLiveMetrics {
  rps: number;
  p99LatencyMs: number;
  errorRatePct: number;
  cpuPct: number;
  memPct: number;
  disconnected?: boolean;
  connPoolUsed?: number;
  connPoolMax?: number;
  cacheHitPct?: number;
  queueLag?: number;
  logIngestMBps?: number;
  bufferUsedPct?: number;
}

export interface EdgeLiveMetrics {
  rps: number;
  p99LatencyMs: number;
  errorRatePct: number;
  protocol: 'HTTP/2' | 'gRPC' | 'TCP' | 'Kafka' | 'WS' | 'UDP' | 'RESP' | 'syslog';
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

export interface CentralizedLogEntry {
  id: string;
  timestamp: string;
  serviceId: string;
  serviceLabel: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  message: string;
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

  logging_pipeline: {
    id: 'logging_pipeline',
    name: 'Centralized Logging & Observability Pipeline',
    category: 'Hyperscale Streaming Ingestion',
    defaultRps: 180000,
    summary: 'DaemonSet log shippers, Kafka partition buffering, parallel consumer parsing, ClickHouse columnar indexing, and S3 Glacier tiering.',
    nodes: [
      { id: 'k8s-nodes', type: 'sreNode', position: { x: 30, y: 170 }, data: { label: 'App Fleet / Pod Nodes', sub: '5,000 Containers stdout/stderr', kind: 'k8s_pod' } },
      { id: 'fluentbit', type: 'sreNode', position: { x: 280, y: 170 }, data: { label: 'Fluentbit / Vector Daemon', sub: 'Tail /var/log/pods • Chunk buffers', kind: 'log_shipper' } },
      { id: 'kafka-logs', type: 'sreNode', position: { x: 540, y: 170 }, data: { label: 'Kafka (raw-logs topic)', sub: '64 Partitions • LZ4 compression', kind: 'queue' } },
      { id: 'logstash-workers', type: 'sreNode', position: { x: 800, y: 70 }, data: { label: 'Logstash / Vector Enriched', sub: 'Grok, GeoIP, PII Masking', kind: 'app' } },
      { id: 'clickhouse-idx', type: 'sreNode', position: { x: 1060, y: 70 }, data: { label: 'ClickHouse / ES Shards', sub: 'Hot SSD Storage (Click CLI)', kind: 'log_indexer' } },
      { id: 's3-cold-logs', type: 'sreNode', position: { x: 1060, y: 280 }, data: { label: 'Object Storage (S3 / GCS)', sub: 'Cold Tier Parquet (365d retention)', kind: 'storage' } },
      { id: 'grafana-explore', type: 'sreNode', position: { x: 1320, y: 70 }, data: { label: 'Grafana & Alertmanager', sub: 'Loki / LogQL / PromQL Dashboard', kind: 'gateway' } },
    ],
    edges: [
      { id: 'le1', source: 'k8s-nodes', target: 'fluentbit', type: 'sreEdge', animated: true },
      { id: 'le2', source: 'fluentbit', target: 'kafka-logs', type: 'sreEdge', animated: true },
      { id: 'le3', source: 'kafka-logs', target: 'logstash-workers', type: 'sreEdge', animated: true },
      { id: 'le4', source: 'logstash-workers', target: 'clickhouse-idx', type: 'sreEdge', animated: true },
      { id: 'le5', source: 'logstash-workers', target: 's3-cold-logs', type: 'sreEdge', animated: true },
      { id: 'le6', source: 'clickhouse-idx', target: 'grafana-explore', type: 'sreEdge', animated: true },
    ],
  },

  uber_dispatch: {
    id: 'uber_dispatch',
    name: 'Uber / Ride-Hailing Real-Time Dispatch Engine',
    category: 'High-Frequency Spatial Telematics',
    defaultRps: 92000,
    summary: 'Driver GPS stream, H3/S2 spatial indexing, Quadtree dynamic pricing, Redis Geo Cluster, and CockroachDB trip ledger.',
    nodes: [
      { id: 'riders-app', type: 'sreNode', position: { x: 30, y: 70 }, data: { label: 'Riders Mobile App', sub: 'Ride request & fare quote', kind: 'customer' } },
      { id: 'drivers-gps', type: 'sreNode', position: { x: 30, y: 280 }, data: { label: 'Driver Fleet GPS Stream', sub: '4s ping interval (UDP / WS)', kind: 'customer' } },
      { id: 'edge-gw', type: 'sreNode', position: { x: 280, y: 170 }, data: { label: 'Edge Envoy Gateway', sub: 'TLS 1.3 & Rate Limiter', kind: 'gateway' } },
      { id: 'kafka-gps', type: 'sreNode', position: { x: 530, y: 280 }, data: { label: 'Kafka (driver.location)', sub: '128 Partitions • Key: Geohash7', kind: 'queue' } },
      { id: 'h3-spatial', type: 'sreNode', position: { x: 790, y: 280 }, data: { label: 'H3 Spatial Indexer', sub: 'Uber H3 Hexagonal Grid (Res 8)', kind: 'app' } },
      { id: 'redis-geo', type: 'sreNode', position: { x: 1040, y: 280 }, data: { label: 'Redis Geo Cluster', sub: 'GEORADIUS lookup < 2ms', kind: 'cache' } },
      { id: 'dispatch-matcher', type: 'sreNode', position: { x: 790, y: 70 }, data: { label: 'Dispatch Match Engine', sub: 'Bipartite graph optimization', kind: 'app' } },
      { id: 'trip-db', type: 'sreNode', position: { x: 1040, y: 70 }, data: { label: 'CockroachDB (Trips)', sub: 'ACID Geo-Partitioned Shards', kind: 'db' } },
    ],
    edges: [
      { id: 'ue1', source: 'riders-app', target: 'edge-gw', type: 'sreEdge', animated: true },
      { id: 'ue2', source: 'drivers-gps', target: 'edge-gw', type: 'sreEdge', animated: true },
      { id: 'ue3', source: 'edge-gw', target: 'kafka-gps', type: 'sreEdge', animated: true },
      { id: 'ue4', source: 'edge-gw', target: 'dispatch-matcher', type: 'sreEdge', animated: true },
      { id: 'ue5', source: 'kafka-gps', target: 'h3-spatial', type: 'sreEdge', animated: true },
      { id: 'ue6', source: 'h3-spatial', target: 'redis-geo', type: 'sreEdge', animated: true },
      { id: 'ue7', source: 'dispatch-matcher', target: 'redis-geo', type: 'sreEdge', animated: true },
      { id: 'ue8', source: 'dispatch-matcher', target: 'trip-db', type: 'sreEdge', animated: true },
    ],
  },

  food_delivery: {
    id: 'food_delivery',
    name: 'Food Delivery Real-Time Order & Logistics (DoorDash/Swiggy)',
    category: '3-Sided Marketplace Orchestration',
    defaultRps: 48000,
    summary: 'Rider, Restaurant Kitchen & Customer coordination, ML prep-time estimator, Kafka order topic, and Redis Cart.',
    nodes: [
      { id: 'eaters', type: 'sreNode', position: { x: 30, y: 50 }, data: { label: 'Hungry Customers', sub: 'Browsing restaurants & menus', kind: 'customer' } },
      { id: 'restaurants', type: 'sreNode', position: { x: 30, y: 190 }, data: { label: 'Restaurant Kitchen POS', sub: 'Tablet Order Accept / Prep', kind: 'customer' } },
      { id: 'couriers', type: 'sreNode', position: { x: 30, y: 330 }, data: { label: 'Delivery Couriers', sub: 'Batched pickup routing', kind: 'customer' } },
      { id: 'food-alb', type: 'sreNode', position: { x: 280, y: 190 }, data: { label: 'App Load Balancer', sub: 'HTTP/2 & WebSocket ingress', kind: 'lb' } },
      { id: 'order-orch', type: 'sreNode', position: { x: 540, y: 80 }, data: { label: 'Order State Machine', sub: 'Saga Coordinator (Golang)', kind: 'app' } },
      { id: 'kitchen-dispatcher', type: 'sreNode', position: { x: 540, y: 280 }, data: { label: 'Kitchen & Courier Matcher', sub: 'Dynamic assignment optimizer', kind: 'app' } },
      { id: 'eta-ml-engine', type: 'sreNode', position: { x: 800, y: 190 }, data: { label: 'ETA Prediction (ML)', sub: 'Prep + Traffic travel inference', kind: 'app' } },
      { id: 'kafka-orders', type: 'sreNode', position: { x: 800, y: 80 }, data: { label: 'Kafka (order.lifecycle)', sub: 'Compacted event stream', kind: 'queue' } },
      { id: 'redis-live-orders', type: 'sreNode', position: { x: 1060, y: 80 }, data: { label: 'Redis Active Orders', sub: 'Sub-second real-time tracking', kind: 'cache' } },
      { id: 'orders-db', type: 'sreNode', position: { x: 1060, y: 280 }, data: { label: 'Postgres (Order History)', sub: 'Read Replicas • Multi-AZ', kind: 'db' } },
    ],
    edges: [
      { id: 'fe1', source: 'eaters', target: 'food-alb', type: 'sreEdge', animated: true },
      { id: 'fe2', source: 'restaurants', target: 'food-alb', type: 'sreEdge', animated: true },
      { id: 'fe3', source: 'couriers', target: 'food-alb', type: 'sreEdge', animated: true },
      { id: 'fe4', source: 'food-alb', target: 'order-orch', type: 'sreEdge', animated: true },
      { id: 'fe5', source: 'food-alb', target: 'kitchen-dispatcher', type: 'sreEdge', animated: true },
      { id: 'fe6', source: 'order-orch', target: 'kafka-orders', type: 'sreEdge', animated: true },
      { id: 'fe7', source: 'kitchen-dispatcher', target: 'eta-ml-engine', type: 'sreEdge', animated: true },
      { id: 'fe8', source: 'kitchen-dispatcher', target: 'kafka-orders', type: 'sreEdge', animated: true },
      { id: 'fe9', source: 'order-orch', target: 'redis-live-orders', type: 'sreEdge', animated: true },
      { id: 'fe10', source: 'order-orch', target: 'orders-db', type: 'sreEdge', animated: true },
    ],
  },
};

export function generateCentralizedLogs(
  nodes: Node[],
  activeFault: string,
  faultyNodeId: string | null,
  nodeMetrics?: Record<string, NodeLiveMetrics>,
  stressMultiplier = 1
): CentralizedLogEntry[] {
  const logs: CentralizedLogEntry[] = [];
  const timestamp = new Date().toTimeString().split(' ')[0];

  nodes.forEach((n, idx) => {
    const isFaulty = n.id === faultyNodeId && activeFault !== 'NONE';
    const isDisconnected = Boolean(nodeMetrics?.[n.id]?.disconnected);
    const label = String(n.data.label);

    if (isDisconnected) {
      logs.push({
        id: `${n.id}-${Date.now()}-disc-${idx}`,
        timestamp,
        serviceId: n.id,
        serviceLabel: label,
        level: 'ERROR',
        message: `TOPOLOGY WIRE REMOVED: ${label} has no active incoming/outgoing path — traffic dropped / isolated`,
      });
      return;
    }

    if (isFaulty) {
      if (activeFault === 'GEO_HOTSPOT') {
        logs.push({
          id: `${n.id}-${Date.now()}-1-${idx}`,
          timestamp,
          serviceId: n.id,
          serviceLabel: label,
          level: 'ERROR',
          message: `Spatial partition lock contention on H3 index 882681a339fffff; 420 req queued`,
        });
      } else if (activeFault === 'LOG_BACKPRESSURE') {
        logs.push({
          id: `${n.id}-${Date.now()}-2-${idx}`,
          timestamp,
          serviceId: n.id,
          serviceLabel: label,
          level: 'ERROR',
          message: `Disk write queue full on ClickHouse node; write latency 3400ms (buffer saturated)`,
        });
      } else if (activeFault === 'DB_POOL') {
        logs.push({
          id: `${n.id}-${Date.now()}-3-${idx}`,
          timestamp,
          serviceId: n.id,
          serviceLabel: label,
          level: 'ERROR',
          message: `ConnectionPoolExhausted: 99/100 connections active, checkout latency p99=2850ms`,
        });
      } else if (activeFault === 'FD_EXHAUSTION') {
        logs.push({
          id: `${n.id}-${Date.now()}-4-${idx}`,
          timestamp,
          serviceId: n.id,
          serviceLabel: label,
          level: 'ERROR',
          message: `accept4(3) failed: EMFILE Too many open files (limit: 1024)`,
        });
      } else {
        logs.push({
          id: `${n.id}-${Date.now()}-5-${idx}`,
          timestamp,
          serviceId: n.id,
          serviceLabel: label,
          level: 'WARN',
          message: `High latency detected: p99 exceeded 1500ms threshold`,
        });
      }
    } else if (stressMultiplier >= 5 && idx % 2 === 0) {
      logs.push({
        id: `${n.id}-${Date.now()}-stress-${idx}`,
        timestamp,
        serviceId: n.id,
        serviceLabel: label,
        level: 'WARN',
        message: `High stress (${stressMultiplier}x traffic load): queue depth & p99 tail latency climbing`,
      });
    } else if (Math.random() < 0.25) {
      logs.push({
        id: `${n.id}-${Date.now()}-${idx}`,
        timestamp,
        serviceId: n.id,
        serviceLabel: label,
        level: 'INFO',
        message: `Processed batch successfully (${stressMultiplier}x load); health check 200 OK`,
      });
    }
  });

  return logs;
}

export function tickSimulation(
  nodes: Node[],
  edges: Edge[],
  faultyNodeId: string | null,
  activeFault: string,
  baseRps: number,
  stressMultiplier = 1
): {
  nodeMetrics: Record<string, NodeLiveMetrics>;
  edgeMetrics: Record<string, EdgeLiveMetrics>;
  systemAvailability: number;
  systemP99: number;
} {
  const nodeMetrics: Record<string, NodeLiveMetrics> = {};
  const edgeMetrics: Record<string, EdgeLiveMetrics> = {};

  const connectedNodeIds = new Set<string>();
  const outgoingCount = new Map<string, number>();
  const incomingCount = new Map<string, number>();

  for (const e of edges) {
    connectedNodeIds.add(e.source);
    connectedNodeIds.add(e.target);
    outgoingCount.set(e.source, (outgoingCount.get(e.source) || 0) + 1);
    incomingCount.set(e.target, (incomingCount.get(e.target) || 0) + 1);
  }

  const isDegraded = Boolean(faultyNodeId && activeFault !== 'NONE');
  const jitter = (Math.random() - 0.5) * 0.08;
  const stressFactor = Math.max(1, stressMultiplier);
  const stressPenalty = stressFactor > 1 ? (stressFactor - 1) * 1.4 : 0;

  for (const n of nodes) {
    const isTarget = n.id === faultyNodeId && isDegraded;
    const isOrphan = nodes.length > 1 && !connectedNodeIds.has(n.id);
    const hasNoDownstream =
      nodes.length > 1 &&
      n.data.kind !== 'customer' &&
      (outgoingCount.get(n.id) || 0) === 0;
    const isDisconnected = isOrphan || hasNoDownstream;

    let rps = isDisconnected ? 0 : Math.round(baseRps * stressFactor * (0.8 + Math.random() * 0.4));
    let p99 = Math.round((14 + Math.random() * 12) * (1 + (stressFactor - 1) * 0.45));
    let errRate = isDisconnected
      ? 45.0
      : Number(Math.min(95, Math.random() * 0.05 + stressPenalty).toFixed(2));
    let cpu = Math.min(100, Math.round((28 + Math.random() * 18) * (1 + (stressFactor - 1) * 0.25)));
    let mem = Math.min(100, Math.round((42 + Math.random() * 12) * (1 + (stressFactor - 1) * 0.12)));
    let connPoolUsed = Math.min(100, Math.round(18 * stressFactor));
    const connPoolMax = 100;
    let cacheHitPct = Math.max(10, Number((94.8 - (stressFactor - 1) * 4).toFixed(1)));
    let queueLag = Math.round(12 * stressFactor * stressFactor);
    let logIngestMBps = Math.round((baseRps / 1200) * stressFactor);
    let bufferUsedPct = Math.min(100, Math.round(14 * stressFactor));

    if (isDisconnected) {
      p99 = Math.max(p99, 1400);
      cpu = Math.max(cpu, 72);
    }

    if (activeFault === 'GEO_HOTSPOT' && isTarget) {
      p99 = 2950;
      errRate = 41.5;
      cpu = 94;
    }

    if (n.data.kind === 'log_shipper') {
      bufferUsedPct = isTarget || activeFault === 'LOG_BACKPRESSURE' ? 98 : bufferUsedPct;
      if (bufferUsedPct > 90) {
        p99 = 2400;
        errRate = Math.max(errRate, 38.5);
        cpu = 88;
      }
    }

    if (n.data.kind === 'log_indexer') {
      logIngestMBps = isTarget || activeFault === 'LOG_BACKPRESSURE' ? 12 : logIngestMBps;
      if (isTarget || activeFault === 'LOG_BACKPRESSURE') {
        p99 = 3900;
        cpu = 99;
        errRate = Math.max(errRate, 44.0);
      }
    }

    if (n.data.kind === 'cache') {
      cacheHitPct = isTarget ? 2.1 : cacheHitPct;
      if (isTarget) {
        p99 = 420;
        errRate = Math.max(errRate, 24.5);
        mem = 98;
      }
    }

    if (n.data.kind === 'db') {
      connPoolUsed = isTarget || stressFactor >= 5 ? 98 : connPoolUsed;
      if (isTarget || activeFault === 'DB_POOL' || connPoolUsed >= 95) {
        p99 = Math.max(p99, 2850);
        errRate = Math.max(errRate, 42.0);
        cpu = 96;
        connPoolUsed = 99;
      }
    }

    if (n.data.kind === 'queue') {
      queueLag = isTarget || activeFault === 'LOG_BACKPRESSURE' ? 184000 : queueLag;
      if (isTarget || activeFault === 'LOG_BACKPRESSURE') {
        p99 = 1450;
        errRate = Math.max(errRate, 22.0);
      }
    }

    if (n.data.kind === 'dns' && isTarget) {
      p99 = 1600;
      errRate = Math.max(errRate, 38.0);
    }

    if (n.data.kind === 'app' || n.data.kind === 'k8s_pod') {
      if (isTarget) {
        if (activeFault === 'CPU_RUNAWAY') {
          cpu = 99;
          p99 = 3800;
          errRate = Math.max(errRate, 34.0);
        } else if (activeFault === 'MEM_LEAK') {
          mem = 97;
          p99 = 2400;
          errRate = Math.max(errRate, 28.5);
        } else if (activeFault === 'FD_EXHAUSTION') {
          errRate = Math.max(errRate, 58.2);
          p99 = 1950;
          cpu = 88;
        } else if (activeFault === 'CRASHLOOP' || activeFault === 'IMAGE_PULL') {
          errRate = 89.0;
          p99 = 5200;
          rps = 0;
        }
      }
    }

    if (activeFault === 'DB_POOL' && (n.data.kind === 'app' || n.data.kind === 'gateway')) {
      p99 = Math.max(p99, 1850);
      errRate = Math.max(errRate, 26.4);
      cpu = Math.min(100, cpu + 35);
    }

    nodeMetrics[n.id] = {
      rps,
      p99LatencyMs: p99,
      errorRatePct: errRate,
      cpuPct: cpu,
      memPct: mem,
      disconnected: isDisconnected,
      connPoolUsed,
      connPoolMax,
      cacheHitPct,
      queueLag,
      logIngestMBps,
      bufferUsedPct,
    };
  }

  for (const e of edges) {
    const srcMetrics = nodeMetrics[e.source];
    const tgtMetrics = nodeMetrics[e.target];
    const flowRps = srcMetrics ? Math.round(srcMetrics.rps * (0.95 + jitter)) : baseRps * stressFactor;
    const latency = tgtMetrics ? tgtMetrics.p99LatencyMs : 12;
    const err = tgtMetrics ? tgtMetrics.errorRatePct : 0.01;

    let proto: EdgeLiveMetrics['protocol'] = 'HTTP/2';
    let verbs = 'GET 70% | POST 30%';

    const tgtNode = nodes.find((n) => n.id === e.target);
    const tgtKind = tgtNode?.data.kind;

    if (e.source === 'k8s-nodes' || e.target === 'fluentbit') {
      proto = 'syslog';
      verbs = 'Unix Socket /var/log/pods';
    } else if (tgtKind === 'log_indexer') {
      proto = 'TCP';
      verbs = 'ClickHouse Native / Bulk JSON';
    } else if (tgtKind === 'db') {
      proto = 'TCP';
      verbs = 'SQL / Mutation';
    } else if (tgtKind === 'queue') {
      proto = 'Kafka';
      verbs = 'PRODUCE batch.size=128k (lz4)';
    } else if (tgtKind === 'dns') {
      proto = 'UDP';
      verbs = 'DNS A/AAAA (DoH/UDP :53)';
    } else if (tgtKind === 'cache') {
      proto = 'RESP';
      verbs = 'GEORADIUS / SET (Pipeline 16)';
    } else if (tgtKind === 'k8s_svc' || tgtKind === 'k8s_pod' || tgtNode?.id === 'parser-svc' || tgtNode?.id === 'logstash-workers') {
      proto = 'gRPC';
      verbs = 'gRPC Stream (Protobuf)';
    } else if (e.source === 'chat-users' || tgtKind === 'ws-gw' || e.source === 'drivers-gps') {
      proto = 'WS';
      verbs = '101 Switching Protocols (GPS)';
    }

    edgeMetrics[e.id] = {
      rps: flowRps,
      p99LatencyMs: latency,
      errorRatePct: err,
      protocol: proto,
      activeVerbs: verbs,
    };
  }

  const allNodes = Object.values(nodeMetrics);
  const anyDisconnected = allNodes.some((m) => m.disconnected);
  const avgErr = allNodes.length ? allNodes.reduce((s, m) => s + m.errorRatePct, 0) / allNodes.length : 0;
  const maxP99 = allNodes.length ? Math.max(...allNodes.map((m) => m.p99LatencyMs)) : 14;
  const hasRealStressOrFault = isDegraded || anyDisconnected || stressFactor > 1;
  const systemAvailability = hasRealStressOrFault
    ? Number(Math.max(40, 100 - avgErr * 2.2).toFixed(2))
    : 99.98;

  return {
    nodeMetrics,
    edgeMetrics,
    systemAvailability,
    systemP99: hasRealStressOrFault ? maxP99 : 18,
  };
}