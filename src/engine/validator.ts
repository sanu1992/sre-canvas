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
  | 'llm_rag';

export interface ScenarioConfig {
  id: ScenarioId;
  name: string;
  severity: string;
  availability: number;
  httpErrors: number;
  rtoMinutes: number;
  targetKind: string;
  rootCause: 'FD_EXHAUSTION' | 'DISK_FULL' | 'DB_POOL' | 'CACHE_DOWN';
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

  if (scenarioId === 'youtube' && !types.has('cdn')) {
    issues.push({ severity: 'error', message: 'YouTube requires a CDN for edge video delivery.' });
  }
  if (scenarioId === 'youtube' && !types.has('storage')) {
    issues.push({ severity: 'error', message: 'YouTube requires Object Storage (S3/MinIO) for video chunks.' });
  }
  if (scenarioId === 'email' && !types.has('mail')) {
    issues.push({ severity: 'error', message: 'Email Server requires an SMTP/IMAP Mail Server node.' });
  }
  if ((scenarioId === 'auth' || scenarioId === 'urlshortener') && !types.has('cache')) {
    issues.push({ severity: 'error', message: `${SCENARIOS[scenarioId].name} requires a Redis Cache for low-latency reads.` });
  }
  if ((scenarioId === 'ecommerce' || scenarioId === 'chat') && !types.has('queue')) {
    issues.push({ severity: 'error', message: `${SCENARIOS[scenarioId].name} requires a Message Queue (Kafka/RabbitMQ) for async fan-out/orders.` });
  }
  if (scenarioId === 'llm_rag' && !types.has('db')) {
    issues.push({ severity: 'error', message: 'LLM RAG API requires a Database / Vector Store node.' });
  }

  for (const edge of edges) {
    const src = nodeById.get(edge.source)?.data.kind;
    const tgt = nodeById.get(edge.target)?.data.kind;
    if (src === 'customer' && (tgt === 'db' || tgt === 'app' || tgt === 'cache')) {
      issues.push({
        severity: 'error',
        message: `Direct wiring violation: Customer -> ${String(tgt).toUpperCase()} bypasses edge/LB.`,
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