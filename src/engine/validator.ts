import type { Edge, Node } from '@xyflow/react';

export interface ValidationIssue {
  severity: 'error' | 'warn' | 'ok';
  message: string;
}

export type ScenarioId =
  | 'payment'
  | 'email'
  | 'youtube'
  | 'auth'
  | 'ecommerce'
  | 'chat'
  | 'urlshortener'
  | 'llm_rag'
  | 'k8s_gitops'
  | 'webcrawler'
  | 'logging_pipeline'
  | 'uber_dispatch'
  | 'food_delivery';

export interface ScenarioConfig {
  id: ScenarioId;
  name: string;
  severity: string;
  availability: number;
  httpErrors: number;
  rtoMinutes: number;
  targetKind: string;
  rootCause:
    | 'FD_EXHAUSTION'
    | 'DISK_FULL'
    | 'DB_POOL'
    | 'CACHE_DOWN'
    | 'CRASHLOOP'
    | 'IMAGE_PULL'
    | 'ARGOCD_DRIFT'
    | 'LOG_BACKPRESSURE'
    | 'GEO_HOTSPOT';
  serviceName: string;
  summary: string;
}

export const SCENARIOS: Record<ScenarioId, ScenarioConfig> = {
  payment: {
    id: 'payment',
    name: 'Payment API',
    severity: 'SEV-2',
    availability: 68,
    httpErrors: 32,
    rtoMinutes: 30,
    targetKind: 'app',
    rootCause: 'FD_EXHAUSTION',
    serviceName: 'application.service',
    summary: 'EMFILE: Too many open files on :8080',
  },
  email: {
    id: 'email',
    name: 'Email Server (SMTP/IMAP)',
    severity: 'SEV-2',
    availability: 54,
    httpErrors: 46,
    rtoMinutes: 45,
    targetKind: 'mail',
    rootCause: 'DISK_FULL',
    serviceName: 'postfix.service',
    summary: '/var/spool/postfix 100% full — mail delivery stalled',
  },
  youtube: {
    id: 'youtube',
    name: 'YouTube / Video Streaming',
    severity: 'SEV-2',
    availability: 72,
    httpErrors: 28,
    rtoMinutes: 20,
    targetKind: 'app',
    rootCause: 'DB_POOL',
    serviceName: 'video-api.service',
    summary: 'Origin DB connection pool exhausted (missing CDN/Cache offload)',
  },
  auth: {
    id: 'auth',
    name: 'Auth / Identity Service',
    severity: 'SEV-1',
    availability: 41,
    httpErrors: 59,
    rtoMinutes: 15,
    targetKind: 'cache',
    rootCause: 'CACHE_DOWN',
    serviceName: 'redis.service',
    summary: 'Redis session store OOMKilled — login requests failing with 500',
  },
  ecommerce: {
    id: 'ecommerce',
    name: 'E-Commerce Checkout (Amazon)',
    severity: 'SEV-1',
    availability: 62,
    httpErrors: 38,
    rtoMinutes: 15,
    targetKind: 'app',
    rootCause: 'DB_POOL',
    serviceName: 'checkout.service',
    summary: 'Flash sale traffic spike saturated DB locks without async Queue',
  },
  chat: {
    id: 'chat',
    name: 'Real-Time Chat (WhatsApp/Slack)',
    severity: 'SEV-2',
    availability: 74,
    httpErrors: 26,
    rtoMinutes: 25,
    targetKind: 'app',
    rootCause: 'FD_EXHAUSTION',
    serviceName: 'ws-gateway.service',
    summary: 'WebSocket connection storm hit ulimit open-file descriptor ceiling',
  },
  urlshortener: {
    id: 'urlshortener',
    name: 'URL Shortener (Bit.ly)',
    severity: 'SEV-2',
    availability: 79,
    httpErrors: 21,
    rtoMinutes: 20,
    targetKind: 'cache',
    rootCause: 'CACHE_DOWN',
    serviceName: 'redis-redirect.service',
    summary: 'Cache eviction storm causing 301 redirect latency spikes',
  },
  llm_rag: {
    id: 'llm_rag',
    name: 'LLM Inference & RAG API (Applied AI)',
    severity: 'SEV-2',
    availability: 65,
    httpErrors: 35,
    rtoMinutes: 30,
    targetKind: 'app',
    rootCause: 'DISK_FULL',
    serviceName: 'vllm-worker.service',
    summary: 'Model cache & debug logs filled /var/log — inference workers crashing',
  },
  k8s_gitops: {
    id: 'k8s_gitops',
    name: 'Kubernetes + ArgoCD GitOps Pipeline',
    severity: 'SEV-1',
    availability: 58,
    httpErrors: 42,
    rtoMinutes: 15,
    targetKind: 'k8s_pod',
    rootCause: 'CRASHLOOP',
    serviceName: 'api-deployment',
    summary: 'Bad release v2.4-bad caused CrashLoopBackOff across K8s pods',
  },
  webcrawler: {
    id: 'webcrawler',
    name: 'Hyperscale Web Crawler (Googlebot-style)',
    severity: 'SEV-1',
    availability: 59,
    httpErrors: 41,
    rtoMinutes: 20,
    targetKind: 'app',
    rootCause: 'FD_EXHAUSTION',
    serviceName: 'fetcher-fleet.service',
    summary: 'Async DNS resolver socket backlog & open file descriptors exceeded ulimit (EMFILE)',
  },
  logging_pipeline: {
    id: 'logging_pipeline',
    name: 'Centralized Logging & Observability Pipeline',
    severity: 'SEV-1',
    availability: 64,
    httpErrors: 36,
    rtoMinutes: 15,
    targetKind: 'log_indexer',
    rootCause: 'LOG_BACKPRESSURE',
    serviceName: 'clickhouse-cluster.service',
    summary: 'ClickHouse / Elasticsearch indexer disk I/O saturated; backpressure halted Fluentbit buffers',
  },
  uber_dispatch: {
    id: 'uber_dispatch',
    name: 'Uber / Ride-Hailing Real-Time Dispatch Engine',
    severity: 'SEV-1',
    availability: 61,
    httpErrors: 39,
    rtoMinutes: 15,
    targetKind: 'app',
    rootCause: 'GEO_HOTSPOT',
    serviceName: 'dispatch-matcher.service',
    summary: 'Geohash spatial partition lock contention on driver match ring during concert rush',
  },
  food_delivery: {
    id: 'food_delivery',
    name: 'Food Delivery Real-Time Order & Logistics (DoorDash/Swiggy)',
    severity: 'SEV-1',
    availability: 66,
    httpErrors: 34,
    rtoMinutes: 20,
    targetKind: 'app',
    rootCause: 'DB_POOL',
    serviceName: 'kitchen-dispatcher.service',
    summary: 'Two-phase lock contention on restaurant inventory and courier assignment transactions',
  },
};

export interface IncidentState {
  active: boolean;
  resolved: boolean;
  scenario: ScenarioConfig;
  faultyNodeId: string | null;
}

export function validateArchitecture(
  nodes: Node[],
  edges: Edge[],
  apiCritical: boolean,
  scenarioId: ScenarioId
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const types = new Set(nodes.map((n) => String(n.data.kind)));
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  if (nodes.length === 0) {
    return [{ severity: 'error', message: 'Canvas is empty. Add components from the left sidebar.' }];
  }

  if (scenarioId === 'uber_dispatch') {
    if (!types.has('cache')) {
      issues.push({ severity: 'error', message: 'Ride-Hailing requires Redis Geospatial (H3/S2 geohash indices) for <5ms driver lookups.' });
    }
    if (!types.has('queue')) {
      issues.push({ severity: 'error', message: 'Ride-Hailing requires Kafka (driver.locations) for high-frequency GPS ingestion.' });
    }
    if (!types.has('db')) {
      issues.push({ severity: 'error', message: 'Missing Trip & Payment State DB (Postgres / CockroachDB) for trip audits.' });
    }
    return issues;
  }

  if (scenarioId === 'food_delivery') {
    if (!types.has('queue')) {
      issues.push({ severity: 'error', message: 'Food Delivery requires Kafka for asynchronous 3-party order lifecycle fan-out.' });
    }
    if (!types.has('cache')) {
      issues.push({ severity: 'error', message: 'Food Delivery requires Redis for live restaurant menu items and courier statuses.' });
    }
    if (!types.has('db')) {
      issues.push({ severity: 'error', message: 'Missing Order & Ledger transactional database.' });
    }
    return issues;
  }

  if (scenarioId === 'logging_pipeline') {
    if (!types.has('log_shipper')) {
      issues.push({ severity: 'error', message: 'Missing Edge Log Shipper (Fluentbit / Vector daemonset).' });
    }
    if (!types.has('queue')) {
      issues.push({ severity: 'error', message: 'Reliability violation: Logging requires Kafka to decouple shippers from indexers.' });
    }
    if (!types.has('log_indexer')) {
      issues.push({ severity: 'error', message: 'Missing Log Indexer & Analytics DB (ClickHouse / Elasticsearch / Loki).' });
    }
    if (!types.has('storage')) {
      issues.push({ severity: 'error', message: 'Missing Cold Object Storage tier (S3/GCS) for log retention > 30 days.' });
    }
    return issues;
  }

  const isK8sMode = scenarioId === 'k8s_gitops' || types.has('k8s_pod') || types.has('argocd');

  if (isK8sMode) {
    if (!types.has('git_repo')) {
      issues.push({ severity: 'error', message: 'Missing Git Repository for source & manifests.' });
    }
    if (!types.has('ci_runner')) {
      issues.push({ severity: 'error', message: 'Missing CI Runner (GitHub Actions / GitLab CI) for automated builds.' });
    }
    if (!types.has('sec_scan')) {
      issues.push({ severity: 'error', message: 'DevSecOps gap: Missing Security Scanner (Trivy) before Container Registry.' });
    }
    if (!types.has('registry')) {
      issues.push({ severity: 'error', message: 'Missing Container Registry (Docker/OCI) to store versioned images.' });
    }
    if (!types.has('argocd')) {
      issues.push({ severity: 'error', message: 'Missing ArgoCD controller for pull-based GitOps reconciliation.' });
    }
    if (!types.has('k8s_ingress') && !types.has('lb')) {
      issues.push({ severity: 'error', message: 'Missing K8s Ingress / Gateway API in front of cluster services.' });
    }
    if (!types.has('k8s_svc')) {
      issues.push({ severity: 'error', message: 'Missing K8s Service (ClusterIP/LoadBalancer) to route traffic to Pods.' });
    }
    if (!types.has('k8s_pod')) {
      issues.push({ severity: 'error', message: 'Missing K8s Deployment / Pods workload.' });
    }
  } else if (scenarioId === 'webcrawler') {
    if (!types.has('queue')) {
      issues.push({ severity: 'error', message: 'Web Crawler requires a URL Frontier (Priority Queue / Kafka).' });
    }
    if (!types.has('dns')) {
      issues.push({ severity: 'error', message: 'Web Crawler requires an Async DNS Cache & Resolver.' });
    }
    if (!types.has('cache')) {
      issues.push({ severity: 'error', message: 'Web Crawler requires a Robots.txt & Host Politeness Cache.' });
    }
    if (!types.has('db')) {
      issues.push({ severity: 'error', message: 'Web Crawler requires a Content Deduplication Store (SimHash DB).' });
    }
    if (!types.has('storage')) {
      issues.push({ severity: 'error', message: 'Web Crawler requires an Object Store for raw WARC documents.' });
    }
  } else {
    if (!types.has('dns')) {
      issues.push({ severity: 'error', message: 'Missing DNS layer for client resolution.' });
    }
    if (!types.has('lb') && !types.has('gateway')) {
      issues.push({ severity: 'error', message: 'Missing Load Balancer or API Gateway.' });
    }

    const appNodes = nodes.filter((n) => n.data.kind === 'app' || n.data.kind === 'mail');
    if (apiCritical && appNodes.length < 2) {
      issues.push({
        severity: 'error',
        message: 'SPOF: Availability is CRITICAL, but fewer than 2 compute/app instances exist.',
      });
    }
  }

  for (const edge of edges) {
    const src = nodeById.get(edge.source)?.data.kind;
    const tgt = nodeById.get(edge.target)?.data.kind;
    if (src === 'customer' && (tgt === 'db' || (tgt === 'app' && !['webcrawler', 'uber_dispatch', 'food_delivery'].includes(scenarioId)))) {
      issues.push({
        severity: 'error',
        message: `Direct wiring violation: Customer -> ${String(tgt).toUpperCase()} bypasses edge/LB/Ingress.`,
      });
    }
  }

  if (issues.length === 0) {
    issues.push({
      severity: 'ok',
      message: `Wiring valid for ${SCENARIOS[scenarioId].name}. Ready for chaos testing.`,
    });
  }

  return issues;
}