export interface ComponentCommandDef {
  cmd: string;
  desc: string;
}

export interface ComponentPlaybook {
  kind: string;
  roleTitle: string;
  whatItDoes: string;
  keyMetricsToWatch: string[];
  commonFailureModes: {
    symptom: string;
    howToSpot: string;
    howToFix: string;
  }[];
  domainCommands: ComponentCommandDef[];
  linuxCommands: ComponentCommandDef[];
}

const DEFAULT_PLAYBOOK: ComponentPlaybook = {
  kind: 'generic',
  roleTitle: 'Distributed Service Node',
  whatItDoes: 'Processes upstream requests, enforces timeouts/retries, and interacts with downstream dependencies.',
  keyMetricsToWatch: ['p99 latency', '5xx error rate', 'CPU / memory saturation', 'open sockets/FDs'],
  commonFailureModes: [
    {
      symptom: 'Latency spikes & upstream timeouts',
      howToSpot: 'Run `ss -s` and `top -H` to check thread/socket saturation.',
      howToFix: 'Mitigate runaway workers (`kill -9 <PID>`), raise limits (`ulimit -n 65535`), or restart service.',
    },
  ],
  domainCommands: [],
  linuxCommands: [
    { cmd: 'top -H', desc: 'Inspect process & thread CPU usage' },
    { cmd: 'ss -tulpn', desc: 'Inspect listening ports & TCP socket states' },
    { cmd: 'journalctl -n 20', desc: 'View recent service logs' },
  ],
};

export const COMPONENT_PLAYBOOKS: Record<string, ComponentPlaybook> = {
  cache: {
    kind: 'cache',
    roleTitle: 'In-Memory Cache / Geospatial & Session Store (Redis)',
    whatItDoes:
      'Serves sub-millisecond reads/writes from RAM—used for session tokens, idempotency locks, rate limits, robots.txt/politeness state, or H3 geospatial driver lookups.',
    keyMetricsToWatch: [
      'Cache Hit Ratio (target > 90% for hot reads)',
      'Memory usage vs maxmemory & eviction policy (LRU/LFU)',
      'Command latency & slowlog entries',
      'Client connections & replication lag',
    ],
    commonFailureModes: [
      {
        symptom: 'Cache Hit Ratio plummets (< 20%) + DB traffic surges (Cache Stampede / Eviction Storm)',
        howToSpot: 'Run `redis-cli info stats` and `redis-cli info memory` to check evicted_keys and hit rate.',
        howToFix: 'Add jittered TTLs, enable request coalescing/singleflight on misses, or scale memory/shards.',
      },
      {
        symptom: 'High memory pressure or OOM risk',
        howToSpot: 'Run `redis-cli info memory` and `redis-cli slowlog get 5`.',
        howToFix: 'Inspect large keys/TTL missing keys, tune eviction policy, or restart/failover cleanly.',
      },
    ],
    domainCommands: [
      { cmd: 'redis-cli info memory', desc: 'Check used_memory, maxmemory, fragmentation & eviction policy' },
      { cmd: 'redis-cli info stats', desc: 'Check keyspace_hits, keyspace_misses, hit ratio & evicted_keys' },
      { cmd: 'redis-cli slowlog get 5', desc: 'Inspect slow Redis commands blocking the event loop' },
      { cmd: 'redis-cli latency doctor', desc: 'Diagnose Redis latency spikes & fork/AOF stalls' },
    ],
    linuxCommands: [
      { cmd: 'free -m', desc: 'Check host RAM & page cache headroom' },
      { cmd: 'ss -tulpn', desc: 'Check Redis port :6379 & client connection queues' },
      { cmd: 'dmesg -T', desc: 'Check kernel OOM killer events' },
    ],
  },

  queue: {
    kind: 'queue',
    roleTitle: 'Distributed Event Stream / Message Broker (Kafka / Frontier)',
    whatItDoes:
      'Decouples producers from consumers using partitioned, append-only logs—used for orders, settlements, GPS events, URL frontier scheduling, or raw log buffering.',
    keyMetricsToWatch: [
      'Consumer Group Lag (unprocessed message backlog)',
      'Partition skew / Under-Replicated Partitions (ISR)',
      'Producer batching, compression (lz4/snappy) & broker disk/network throughput',
    ],
    commonFailureModes: [
      {
        symptom: 'Consumer lag spikes into tens/hundreds of thousands of messages',
        howToSpot: 'Run `kafka-consumer-groups --describe` to identify lagging partitions.',
        howToFix: 'Scale consumer workers up to partition count, fix slow downstream DB/API sinks, or inspect poison messages.',
      },
      {
        symptom: 'Log or event buffer backpressure',
        howToSpot: 'Run `kafka-topics --describe` and check broker disk/network saturation.',
        howToFix: 'Verify broker health, retention policy, and consumer commit progress.',
      },
    ],
    domainCommands: [
      { cmd: 'kafka-consumer-groups --describe --all-groups', desc: 'Inspect consumer lag & current offsets per partition' },
      { cmd: 'kafka-topics --describe', desc: 'Inspect partition count, leader & In-Sync Replicas (ISR)' },
      { cmd: 'kafka-broker-api-versions', desc: 'Check broker health & protocol readiness' },
    ],
    linuxCommands: [
      { cmd: 'df -h', desc: 'Check log segment partition disk usage' },
      { cmd: 'iostat -xz 1', desc: 'Check sequential disk write utilization' },
      { cmd: 'ss -s', desc: 'Inspect TCP socket states across broker connections' },
    ],
  },

  db: {
    kind: 'db',
    roleTitle: 'Primary / Transactional / Analytical Database (Postgres / MySQL / Vector / Dedup)',
    whatItDoes:
      'Persists durable state, ACID transactions, locks, indexes, or deduplication fingerprints—often the first bottleneck under uncached read spikes or lock contention.',
    keyMetricsToWatch: [
      'Active connections vs connection pool / max_connections',
      'Lock waits / deadlocks & long-running queries',
      'Replication lag & disk IOPS / cache hit ratio',
    ],
    commonFailureModes: [
      {
        symptom: 'Connection pool near 95–100% + p99 latency > 2000ms',
        howToSpot: 'Run `pg_stat_activity` and `db-locks` to see active queries and waiting locks.',
        howToFix: 'Kill runaway/blocked sessions, use connection pooling (PgBouncer), optimize slow queries, or offload reads to cache/replicas.',
      },
    ],
    domainCommands: [
      { cmd: 'pg_stat_activity', desc: 'View active DB connections, query states & pool saturation' },
      { cmd: 'db-locks', desc: 'Inspect row/table lock waits & blocking queries' },
      { cmd: 'db-repl-lag', desc: 'Check primary-to-replica replication lag in ms' },
    ],
    linuxCommands: [
      { cmd: 'iostat -xz 1', desc: 'Check disk IOPS & await latency for WAL/data files' },
      { cmd: 'free -m', desc: 'Check OS shared buffers & memory pressure' },
      { cmd: 'top -H', desc: 'Check DB backend worker CPU usage' },
    ],
  },

  waf: {
    kind: 'waf',
    roleTitle: 'WAF / Rate Limiter / DDoS Shield',
    whatItDoes:
      'Filters malicious payloads, enforces per-client/token rate limits (429), validates TLS/mTLS, and absorbs volumetric or L7 burst traffic before origin services.',
    keyMetricsToWatch: [
      'Allowed vs rate-limited (429) vs blocked (403) request rates',
      'Burst spikes & rule evaluation latency',
      'Connection table / SYN backlog health',
    ],
    commonFailureModes: [
      {
        symptom: 'Legitimate traffic throttled (429) or L7 flood reaching origin',
        howToSpot: 'Run `waf-stats` and `ss -s` to check drop counts and socket states.',
        howToFix: 'Tune rate-limit buckets/burst allowances, block abusive source IPs/ASNs, or raise kernel socket backlog (`sysctl -w`).',
      },
    ],
    domainCommands: [
      { cmd: 'waf-stats', desc: 'View allowed RPS, 429 throttled requests & blocked rules' },
      { cmd: 'waf-rules', desc: 'List active rate-limit & bot/L7 mitigation rules' },
    ],
    linuxCommands: [
      { cmd: 'ss -s', desc: 'Check TCP established, SYN_RECV & TIME_WAIT counts' },
      { cmd: 'sysctl -a | grep net', desc: 'Inspect somaxconn & TCP backlog parameters' },
    ],
  },

  gateway: {
    kind: 'gateway',
    roleTitle: 'API Gateway / Edge Ingress Controller',
    whatItDoes:
      'Routes external/internal traffic, terminates TLS, enforces auth/idempotency/circuit breakers, and aggregates upstream responses.',
    keyMetricsToWatch: [
      'Upstream 502/503/504 error rates & circuit breaker state',
      'Route p95/p99 overhead & retry storm amplification',
      'Active upstream connections',
    ],
    commonFailureModes: [
      {
        symptom: '502/504 errors due to slow or unhealthy upstream services',
        howToSpot: 'Run `gw-routes` and `gw-circuits` to see upstream health and open circuits.',
        howToFix: 'Cap retries with exponential backoff + jitter, trip/isolate failing upstreams, and align timeouts (`upstream < gateway < client`).',
      },
    ],
    domainCommands: [
      { cmd: 'gw-routes', desc: 'Inspect route latency, status codes & upstream targets' },
      { cmd: 'gw-circuits', desc: 'Check circuit breaker states (CLOSED/OPEN) & retry counts' },
    ],
    linuxCommands: [
      { cmd: 'ss -tulpn', desc: 'Inspect listening ports & active socket queues' },
      { cmd: 'journalctl -n 20', desc: 'View gateway access/error logs' },
    ],
  },

  app: {
    kind: 'app',
    roleTitle: 'Application / Microservice / Worker Node',
    whatItDoes:
      'Executes business logic, orchestration, ML/spatial/parsing tasks, or background jobs—managing worker threads, file descriptors, memory heap, and downstream calls.',
    keyMetricsToWatch: [
      'Thread/LWP count & CPU runqueue (`top -H`, `ps -efL`)',
      'Open file descriptors vs `ulimit -n` (`lsof`, `/proc/<pid>/fd`)',
      'Heap/RSS memory & GC/OOM signals (`free -m`, `dmesg`)',
    ],
    commonFailureModes: [
      {
        symptom: 'CPU at ~99% or runaway child process',
        howToSpot: 'Run `top -H` or `ps -efL` to find high-CPU PID/LWP.',
        howToFix: 'Kill runaway PID (`kill -9 <PID>`) and inspect thread/worker concurrency.',
      },
      {
        symptom: 'EMFILE: Too many open files or socket/FD leak',
        howToSpot: 'Run `lsof` or `cat /proc/4821/fd` and check `ulimit`.',
        howToFix: 'Run `ulimit -n 65535` and fix unclosed sockets/files.',
      },
    ],
    domainCommands: [
      { cmd: 'top -H', desc: 'Inspect per-thread (LWP) CPU & state' },
      { cmd: 'lsof', desc: 'Check open file descriptors vs ulimit limit' },
      { cmd: 'cat /proc/4821/fd', desc: 'Inspect open sockets & file descriptors of main app PID' },
    ],
    linuxCommands: [
      { cmd: 'ps -efL', desc: 'List processes & Light-Weight Processes (threads)' },
      { cmd: 'free -m', desc: 'Inspect memory usage & available RAM' },
      { cmd: 'ulimit -n 65535', desc: 'Raise open file descriptor limit' },
    ],
  },

  dns: {
    kind: 'dns',
    roleTitle: 'DNS Resolver / Geo-DNS / Anycast Layer',
    whatItDoes:
      'Resolves domain names to IPs (A/AAAA/CNAME), routes users to nearest PoPs or healthy endpoints, and caches records according to TTL.',
    keyMetricsToWatch: [
      'Query QPS, cache hit ratio & lookup latency (ms)',
      'NXDOMAIN / SERVFAIL error rates & TTL expiration behavior',
      'UDP/TCP socket health',
    ],
    commonFailureModes: [
      {
        symptom: 'DNS lookup timeouts or stale routing during failover',
        howToSpot: 'Run `dig service.internal` and `dns-stats`.',
        howToFix: 'Tune TTLs appropriately for failover vs caching, verify upstream resolvers, and check socket health.',
      },
    ],
    domainCommands: [
      { cmd: 'dig service.internal', desc: 'Test DNS resolution, TTL & resolver response time' },
      { cmd: 'dns-stats', desc: 'Inspect DNS QPS, cache hit rate & NXDOMAIN/SERVFAIL counts' },
    ],
    linuxCommands: [
      { cmd: 'ss -tulpn', desc: 'Verify port :53 UDP/TCP listeners' },
      { cmd: 'journalctl -n 20', desc: 'Check resolver logs' },
    ],
  },

  log_shipper: {
    kind: 'log_shipper',
    roleTitle: 'Log Shipper Daemon (Fluentbit / Vector)',
    whatItDoes:
      'Tails container/host logs, parses/enriches structured fields, buffers chunks locally when downstream is slow, and ships batches to Kafka or indexers.',
    keyMetricsToWatch: [
      'Local chunk buffer utilization (%)—high % means downstream backpressure',
      'Bytes/lines shipped per second & dropped/retry counts',
      'Disk/memory buffer limits',
    ],
    commonFailureModes: [
      {
        symptom: 'Buffer near 95–100% + log delivery stalls',
        howToSpot: 'Run `shipper-status` and `df -h`.',
        howToFix: 'Resolve downstream Kafka/indexer bottleneck, tune chunk/flush intervals, or clear stuck temp buffers safely.',
      },
    ],
    domainCommands: [
      { cmd: 'shipper-status', desc: 'Inspect buffer fill %, flush rate & retry queue' },
      { cmd: 'du -sh /var/*', desc: 'Check log/buffer directory sizes' },
    ],
    linuxCommands: [
      { cmd: 'df -h', desc: 'Check filesystem free space' },
      { cmd: 'iostat -xz 1', desc: 'Check disk I/O wait during log tailing/buffering' },
    ],
  },

  log_indexer: {
    kind: 'log_indexer',
    roleTitle: 'Log Indexer & Analytics Store (ClickHouse / Elasticsearch / Loki)',
    whatItDoes:
      'Ingests high-volume log streams, builds columnar/inverted indexes or compressed chunks, and serves fast search/aggregation queries.',
    keyMetricsToWatch: [
      'Write/ingest throughput (MB/s) & merge/compaction lag',
      'Disk IOPS/utilization (`iostat -xz 1`) & CPU/heap pressure',
      'Query latency & ingestion rejections',
    ],
    commonFailureModes: [
      {
        symptom: 'Ingestion slows down or rejects writes under heavy log burst',
        howToSpot: 'Run `indexer-status` and `iostat -xz 1`.',
        howToFix: 'Reduce high-cardinality/verbose debug logging, check disk I/O saturation, or restart/rebalance indexer node.',
      },
    ],
    domainCommands: [
      { cmd: 'indexer-status', desc: 'Check ingest MB/s, merge queue & write queue health' },
      { cmd: 'iostat -xz 1', desc: 'Inspect SSD/NVMe write latency & %util' },
    ],
    linuxCommands: [
      { cmd: 'df -h', desc: 'Check storage capacity' },
      { cmd: 'top -H', desc: 'Check indexer worker threads & CPU' },
    ],
  },

  k8s_pod: {
    kind: 'k8s_pod',
    roleTitle: 'Kubernetes Deployment / Pods Workload',
    whatItDoes:
      'Runs containerized application replicas managed by a ReplicaSet/Deployment, with liveness/readiness probes, resource requests/limits, and rollout revisions.',
    keyMetricsToWatch: [
      'Pod `READY`, `STATUS` (`Running` vs `CrashLoopBackOff` / `ImagePullBackOff` / `OOMKilled`), and `RESTARTS`',
      'Container logs & pod events (`kubectl describe pod`, `kubectl logs`)',
      'Rollout revision health',
    ],
    commonFailureModes: [
      {
        symptom: 'Pod stuck in CrashLoopBackOff or ImagePullBackOff',
        howToSpot: 'Run `kubectl get pods`, `kubectl describe pod`, and `kubectl logs`.',
        howToFix: 'Roll back bad release with `kubectl rollout undo` (or fix image/config in GitOps).',
      },
    ],
    domainCommands: [
      { cmd: 'kubectl get pods', desc: 'List pod status, ready count, restarts & images' },
      { cmd: 'kubectl describe pod', desc: 'Inspect pod events, image & failure reason' },
      { cmd: 'kubectl logs', desc: 'Inspect container stdout/stderr crash logs' },
      { cmd: 'kubectl rollout undo', desc: 'Rollback deployment to previous healthy revision' },
    ],
    linuxCommands: [
      { cmd: 'kubectl top pods', desc: 'Inspect pod CPU & memory usage' },
      { cmd: 'ps -efL', desc: 'Inspect host/container processes' },
    ],
  },

  argocd: {
    kind: 'argocd',
    roleTitle: 'ArgoCD GitOps Pull Reconciler',
    whatItDoes:
      'Continuously compares desired state in Git against live Kubernetes cluster state and reconciles (`Synced` vs `OutOfSync`, `Healthy` vs `Degraded`).',
    keyMetricsToWatch: [
      'Sync status (`Synced` vs `OutOfSync` config drift)',
      'Health status (`Healthy` vs `Degraded`)',
      'Diff between live cluster and Git manifest',
    ],
    commonFailureModes: [
      {
        symptom: 'Live cluster drifted from Git (e.g., replicas changed manually)',
        howToSpot: 'Run `argocd app list` and `argocd app diff`.',
        howToFix: 'Run `argocd app sync` to reconcile live state back to Git.',
      },
    ],
    domainCommands: [
      { cmd: 'argocd app list', desc: 'Check GitOps Sync & Health status' },
      { cmd: 'argocd app diff', desc: 'Show live vs Git manifest drift' },
      { cmd: 'argocd app sync', desc: 'Reconcile live cluster to match Git desired state' },
    ],
    linuxCommands: [
      { cmd: 'kubectl get pods', desc: 'Verify resulting pod replicas in cluster' },
    ],
  },
};

export function getPlaybookForKind(kind: string): ComponentPlaybook {
  return COMPONENT_PLAYBOOKS[kind] || { ...DEFAULT_PLAYBOOK, kind };
}