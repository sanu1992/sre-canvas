export interface TelemetryPoint {
  timestamp: number;
  timeLabel: string;
  totalRps: number;
  rps2xx: number;
  rps4xx: number;
  rps5xx: number;
  p50Ms: number;
  p90Ms: number;
  p99Ms: number;
  avgCpu: number;
  avgMem: number;
  dbPoolUsedPct: number;
  cacheHitPct: number;
  kafkaLag: number;
  logIngestMBps: number;
  errorBudgetBurnRate: number;
}

export interface PromQlPreset {
  id: string;
  name: string;
  query: string;
  unit: string;
  description: string;
}

export const PROMQL_PRESETS: PromQlPreset[] = [
  {
    id: 'errors_5xx',
    name: '5xx Error Rate',
    query: 'sum(rate(http_requests_total{status=~"5.."}[1m]))',
    unit: 'req/s',
    description: 'Measures catastrophic server-side failure rates across all edge endpoints.',
  },
  {
    id: 'p99_latency',
    name: 'p99 Latency Quantile',
    query: 'histogram_quantile(0.99, sum(rate(http_request_duration_seconds_bucket[1m])) by (le)) * 1000',
    unit: 'ms',
    description: 'Tracks the tail latency experienced by the worst 1% of users.',
  },
  {
    id: 'log_ingest',
    name: 'Log Ingestion Throughput',
    query: 'sum(rate(fluentbit_output_proc_bytes_total[1m])) / 1024 / 1024',
    unit: 'MB/s',
    description: 'Real-time log volume shipped across DaemonSets into Kafka/ClickHouse.',
  },
  {
    id: 'kafka_lag',
    name: 'Kafka Consumer Group Lag',
    query: 'sum(kafka_consumergroup_lag{consumergroup=~".*"}) by (topic)',
    unit: 'records',
    description: 'Detects worker backpressure or unconsumed messages in event streams.',
  },
  {
    id: 'db_pool',
    name: 'PostgreSQL Connection Saturation',
    query: '(pg_stat_activity_connections / pg_settings_max_connections) * 100',
    unit: '%',
    description: 'Connection pool headroom before connection queueing and timeout cascade.',
  },
  {
    id: 'cache_hit',
    name: 'Redis Cache Hit Ratio',
    query: 'redis_keyspace_hits / (redis_keyspace_hits + redis_keyspace_misses) * 100',
    unit: '%',
    description: 'Efficiency of hot-tier cache layer in preventing downstream database stampedes.',
  },
  {
    id: 'burn_rate',
    name: 'SLO Error Budget Burn Rate',
    query: 'slo:error_budget_burn_rate:1h',
    unit: 'x',
    description: 'Multi-window burn rate: 1x consumes 100% budget in 30 days; 14.4x burns 2% in 1 hour (SEV-1).',
  },
];

export function evaluatePromQl(
  query: string,
  history: TelemetryPoint[]
): {
  matchedQuery: string;
  currentValue: number;
  unit: string;
  status: 'nominal' | 'warning' | 'critical';
  series: { timeLabel: string; value: number }[];
} {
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
    logIngestMBps: 180,
    errorBudgetBurnRate: 0.1,
  };

  const normalized = query.toLowerCase();

  if (normalized.includes('fluentbit') || normalized.includes('log') || normalized.includes('bytes')) {
    const series = history.map((h) => ({ timeLabel: h.timeLabel, value: h.logIngestMBps }));
    const val = latest.logIngestMBps;
    const status = val < 30 ? 'critical' : val < 100 ? 'warning' : 'nominal';
    return { matchedQuery: query, currentValue: val, unit: 'MB/s', status, series };
  }

  if (normalized.includes('5..') || normalized.includes('error')) {
    const series = history.map((h) => ({ timeLabel: h.timeLabel, value: h.rps5xx }));
    const val = latest.rps5xx;
    const status = val > 50 ? 'critical' : val > 5 ? 'warning' : 'nominal';
    return { matchedQuery: query, currentValue: val, unit: 'req/s', status, series };
  }

  if (normalized.includes('quantile') || normalized.includes('latency') || normalized.includes('duration')) {
    const series = history.map((h) => ({ timeLabel: h.timeLabel, value: h.p99Ms }));
    const val = latest.p99Ms;
    const status = val > 1500 ? 'critical' : val > 350 ? 'warning' : 'nominal';
    return { matchedQuery: query, currentValue: val, unit: 'ms', status, series };
  }

  if (normalized.includes('kafka') || normalized.includes('lag')) {
    const series = history.map((h) => ({ timeLabel: h.timeLabel, value: h.kafkaLag }));
    const val = latest.kafkaLag;
    const status = val > 10000 ? 'critical' : val > 1000 ? 'warning' : 'nominal';
    return { matchedQuery: query, currentValue: val, unit: 'records', status, series };
  }

  if (normalized.includes('pg') || normalized.includes('conn') || normalized.includes('pool')) {
    const series = history.map((h) => ({ timeLabel: h.timeLabel, value: h.dbPoolUsedPct }));
    const val = latest.dbPoolUsedPct;
    const status = val > 90 ? 'critical' : val > 75 ? 'warning' : 'nominal';
    return { matchedQuery: query, currentValue: val, unit: '%', status, series };
  }

  if (normalized.includes('cache') || normalized.includes('redis') || normalized.includes('hit')) {
    const series = history.map((h) => ({ timeLabel: h.timeLabel, value: h.cacheHitPct }));
    const val = latest.cacheHitPct;
    const status = val < 50 ? 'critical' : val < 85 ? 'warning' : 'nominal';
    return { matchedQuery: query, currentValue: val, unit: '%', status, series };
  }

  if (normalized.includes('burn') || normalized.includes('slo')) {
    const series = history.map((h) => ({ timeLabel: h.timeLabel, value: h.errorBudgetBurnRate }));
    const val = latest.errorBudgetBurnRate;
    const status = val >= 14.4 ? 'critical' : val >= 2.0 ? 'warning' : 'nominal';
    return { matchedQuery: query, currentValue: val, unit: 'x', status, series };
  }

  const series = history.map((h) => ({ timeLabel: h.timeLabel, value: h.totalRps }));
  return { matchedQuery: query, currentValue: latest.totalRps, unit: 'req/s', status: 'nominal', series };
}