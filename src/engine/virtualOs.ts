export type ChaosFault =
  | 'NONE'
  | 'CPU_RUNAWAY'
  | 'MEM_LEAK'
  | 'DISK_FULL'
  | 'FD_EXHAUSTION'
  | 'SYN_FLOOD'
  | 'CRASHLOOP'
  | 'IMAGE_PULL'
  | 'ARGOCD_DRIFT';

export interface ThreadInfo {
  lwp: number;
  name: string;
  cpuPct: number;
  state: 'R' | 'S' | 'D' | 'Z';
}

export interface OsProcess {
  pid: number;
  ppid: number;
  user: string;
  name: string;
  threads: number;
  cpuPct: number;
  memMb: number;
  openFiles: number;
  maxFiles: number;
  state: 'R' | 'S' | 'D' | 'Z';
  port?: number;
  threadList?: ThreadInfo[];
  fdList?: string[];
}

export interface OsFile {
  path: string;
  sizeMb: number;
}

export interface K8sPod {
  name: string;
  ready: string;
  status: 'Running' | 'CrashLoopBackOff' | 'ImagePullBackOff' | 'OOMKilled';
  restarts: number;
  image: string;
  cpu: string;
  mem: string;
}

export interface VirtualOsState {
  hostname: string;
  nodeKind: string;
  serviceName: string;
  kernelVersion: string;
  totalMemMb: number;
  totalDiskMb: number;
  baseDiskMb: number;
  processes: OsProcess[];
  files: OsFile[];
  logs: string[];
  dmesg: string[];
  pods: K8sPod[];
  argoSync: 'Synced' | 'OutOfSync';
  argoHealth: 'Healthy' | 'Degraded';
  activeFault: ChaosFault;
  sysctl: Record<string, string | number>;
  sockStat: {
    tcpInUse: number;
    tcpOrphan: number;
    tcpTw: number;
    tcpAlloc: number;
    tcpMemPages: number;
  };
}

export function createInitialOsState(
  hostname: string,
  serviceName: string,
  nodeKind = 'app'
): VirtualOsState {
  const cleanName = serviceName.replace('.service', '');
  return {
    hostname,
    nodeKind,
    serviceName,
    kernelVersion: 'Linux 6.6.14-sre-hyperscale #4 SMP PREEMPT_DYNAMIC x86_64',
    totalMemMb: 16384,
    totalDiskMb: 102400,
    baseDiskMb: 24576,
    sysctl: {
      'fs.file-max': 2097152,
      'fs.file-nr': '1420 0 2097152',
      'net.core.somaxconn': 4096,
      'net.ipv4.tcp_max_syn_backlog': 4096,
      'net.ipv4.tcp_tw_reuse': 1,
      'net.ipv4.tcp_fin_timeout': 15,
      'vm.swappiness': 10,
      'vm.max_map_count': 262144,
      'vm.overcommit_memory': 1,
    },
    sockStat: {
      tcpInUse: 42,
      tcpOrphan: 0,
      tcpTw: 18,
      tcpAlloc: 64,
      tcpMemPages: 12,
    },
    processes: [
      { pid: 1, ppid: 0, user: 'root', name: '/sbin/init systemd', threads: 1, cpuPct: 0.1, memMb: 48, openFiles: 64, maxFiles: 65535, state: 'S', fdList: ['0 -> /dev/null', '1 -> /dev/kmsg', '2 -> /dev/kmsg', '3 -> anon_inode:[eventpoll]'] },
      { pid: 482, ppid: 1, user: 'systemd-resolve', name: '/lib/systemd/systemd-resolved', threads: 1, cpuPct: 0.1, memMb: 24, openFiles: 18, maxFiles: 65535, state: 'S', port: 53, fdList: ['3 -> socket:[udp 127.0.0.53:53]'] },
      { pid: 812, ppid: 1, user: 'root', name: '/usr/sbin/sshd -D', threads: 1, cpuPct: 0.1, memMb: 24, openFiles: 18, maxFiles: 65535, state: 'S', port: 22, fdList: ['3 -> socket:[tcp 0.0.0.0:22]'] },
      { pid: 1420, ppid: 1, user: 'prom', name: '/usr/bin/node_exporter --collector.procfs=/proc', threads: 4, cpuPct: 0.5, memMb: 62, openFiles: 22, maxFiles: 65535, state: 'S', port: 9100, fdList: ['3 -> socket:[tcp 0.0.0.0:9100]'] },
      {
        pid: 4821,
        ppid: 1,
        user: 'app',
        name: `/opt/bin/${cleanName} --role=${nodeKind}`,
        threads: 32,
        cpuPct: 14.8,
        memMb: 840,
        openFiles: 164,
        maxFiles: 65535,
        state: 'S',
        port: 8080,
        fdList: [
          '0 -> /dev/null',
          '1 -> /var/log/app.log',
          '2 -> /var/log/app.log',
          '3 -> socket:[tcp 0.0.0.0:8080 (LISTEN)]',
          '4 -> anon_inode:[eventpoll]',
          '6 -> socket:[tcp 10.0.12.4:48122->10.0.8.2:5432 (ESTABLISHED)]',
          '8 -> socket:[tcp 10.0.12.4:38901->10.0.9.4:6379 (ESTABLISHED)]',
        ],
        threadList: [
          { lwp: 4821, name: `${cleanName}:main`, cpuPct: 2.1, state: 'S' },
          { lwp: 4822, name: `${cleanName}:worker-0`, cpuPct: 3.4, state: 'S' },
          { lwp: 4823, name: `${cleanName}:worker-1`, cpuPct: 3.1, state: 'S' },
          { lwp: 4824, name: `${cleanName}:worker-2`, cpuPct: 2.8, state: 'S' },
          { lwp: 4825, name: `${cleanName}:worker-3`, cpuPct: 3.4, state: 'S' },
        ],
      },
    ],
    files: [
      { path: '/var/log/app.log', sizeMb: 240 },
      { path: '/var/log/syslog', sizeMb: 110 },
      { path: '/var/log/nginx/access.log', sizeMb: 420 },
      { path: '/var/spool/mail.queue', sizeMb: 14 },
      { path: '/tmp/cache.bin', sizeMb: 65 },
    ],
    logs: [
      `INFO  systemd[1]: Started ${serviceName} (${nodeKind}).`,
      `INFO  ${serviceName}: Runtime initialized with 32 worker threads.`,
      `INFO  ${serviceName}: Downstream pools & health checks nominal.`,
    ],
    dmesg: [
      '[    0.000000] Linux version 6.6.14-sre-hyperscale (gcc 13.2.0)',
      '[    1.240112] TCP: Hash tables configured (established 262144 bind 262144)',
      '[    2.410211] eth0: NIC Link is Up 10000 Mbps Full Duplex',
    ],
    pods: [
      { name: `${cleanName}-7d9f8b-x1a2`, ready: '1/1', status: 'Running', restarts: 0, image: `registry.local/${cleanName}:v2.3`, cpu: '110m', mem: '240Mi' },
      { name: `${cleanName}-7d9f8b-k9p4`, ready: '1/1', status: 'Running', restarts: 0, image: `registry.local/${cleanName}:v2.3`, cpu: '105m', mem: '235Mi' },
      { name: `${cleanName}-7d9f8b-m3q8`, ready: '1/1', status: 'Running', restarts: 0, image: `registry.local/${cleanName}:v2.3`, cpu: '112m', mem: '242Mi' },
    ],
    argoSync: 'Synced',
    argoHealth: 'Healthy',
    activeFault: 'NONE',
  };
}

export function getOsMetrics(state: VirtualOsState) {
  const cpuPct = Math.min(100, Number(state.processes.reduce((s, p) => s + p.cpuPct, 0).toFixed(1)));
  const usedMemMb = Math.min(state.totalMemMb, state.processes.reduce((s, p) => s + p.memMb, 0) + 640);
  const memPct = Math.round((usedMemMb / state.totalMemMb) * 100);
  const filesMb = state.files.reduce((s, f) => s + f.sizeMb, 0);
  const usedDiskMb = Math.min(state.totalDiskMb, state.baseDiskMb + filesMb);
  const diskPct = Math.round((usedDiskMb / state.totalDiskMb) * 100);
  const appProc = state.processes.find((p) => p.pid === 4821) || state.processes[state.processes.length - 1];

  return { cpuPct, usedMemMb, memPct, usedDiskMb, diskPct, appProc };
}

export function injectOsFault(state: VirtualOsState, fault: ChaosFault): VirtualOsState {
  const fresh = createInitialOsState(state.hostname, state.serviceName, state.nodeKind);
  if (fault === 'NONE') return fresh;

  if (fault === 'CPU_RUNAWAY') {
    fresh.activeFault = 'CPU_RUNAWAY';
    fresh.processes.push({
      pid: 9104,
      ppid: 4821,
      user: 'app',
      name: '/usr/local/bin/heavy-worker --threads=128',
      threads: 128,
      cpuPct: 88.5,
      memMb: 420,
      openFiles: 44,
      maxFiles: 65535,
      state: 'R',
      threadList: Array.from({ length: 6 }).map((_, i) => ({
        lwp: 9104 + i,
        name: `heavy-worker:${i}`,
        cpuPct: 14.5,
        state: 'R',
      })),
    });
    fresh.logs.push(`WARN  ${state.serviceName}: runqueue saturation detected; p99 latency degraded`);
    return fresh;
  }

  if (fault === 'MEM_LEAK') {
    fresh.activeFault = 'MEM_LEAK';
    fresh.processes = fresh.processes.map((p) =>
      p.pid === 4821 ? { ...p, memMb: 15480, cpuPct: 42.0, state: 'D' } : p
    );
    fresh.dmesg.push('[48120.44] Out of memory: Memory pressure critical on PID 4821');
    fresh.logs.push(`ERROR ${state.serviceName}: memory pressure / GC stalls near heap limit`);
    return fresh;
  }

  if (fault === 'DISK_FULL') {
    fresh.activeFault = 'DISK_FULL';
    fresh.files = fresh.files.map((f) =>
      f.path === '/var/log/app.log' ? { ...f, sizeMb: 76800 } : f
    );
    fresh.logs.push(`ERROR ${state.serviceName}: No space left on device (ENOSPC) writing /var/log/app.log`);
    return fresh;
  }

  if (fault === 'FD_EXHAUSTION') {
    fresh.activeFault = 'FD_EXHAUSTION';
    fresh.processes = fresh.processes.map((p) =>
      p.pid === 4821 ? { ...p, openFiles: 1024, maxFiles: 1024, cpuPct: 62.0 } : p
    );
    fresh.sysctl['fs.file-nr'] = '1024 0 1024';
    fresh.logs.push(`ERROR ${state.serviceName}: accept4() failed: Too many open files (EMFILE)`);
    return fresh;
  }

  if (fault === 'SYN_FLOOD') {
    fresh.activeFault = 'SYN_FLOOD';
    fresh.sockStat.tcpInUse = 4096;
    fresh.sockStat.tcpTw = 8192;
    fresh.dmesg.push('[9128.44] TCP: Possible SYN flooding / connection surge detected');
    fresh.logs.push(`WARN  ${state.serviceName}: socket backlog under heavy load`);
    return fresh;
  }

  if (fault === 'CRASHLOOP') {
    fresh.activeFault = 'CRASHLOOP';
    fresh.argoHealth = 'Degraded';
    fresh.pods = fresh.pods.map((pod, idx) =>
      idx === 0
        ? { ...pod, ready: '0/1', status: 'CrashLoopBackOff', restarts: 9, image: 'registry.local/api:v2.4-bad' }
        : pod
    );
    fresh.logs.push('FATAL panic: missing required config in release v2.4-bad (exit code 1)');
    return fresh;
  }

  if (fault === 'IMAGE_PULL') {
    fresh.activeFault = 'IMAGE_PULL';
    fresh.argoHealth = 'Degraded';
    fresh.pods = fresh.pods.map((pod, idx) =>
      idx === 1
        ? { ...pod, ready: '0/1', status: 'ImagePullBackOff', restarts: 0, image: 'registry.local/api:v2.5-missing' }
        : pod
    );
    fresh.logs.push('ERROR kubelet: Failed to pull image "registry.local/api:v2.5-missing"');
    return fresh;
  }

  if (fault === 'ARGOCD_DRIFT') {
    fresh.activeFault = 'ARGOCD_DRIFT';
    fresh.argoSync = 'OutOfSync';
    fresh.argoHealth = 'Degraded';
    fresh.pods = [fresh.pods[0]];
    fresh.logs.push('WARN  argocd: Live replicas=1 drifted from Git desired replicas=3');
    return fresh;
  }

  return fresh;
}

function isFaultResolved(state: VirtualOsState): boolean {
  const m = getOsMetrics(state);
  if (state.activeFault === 'CPU_RUNAWAY') return !state.processes.some((p) => p.pid === 9104);
  if (state.activeFault === 'MEM_LEAK') return m.memPct < 65;
  if (state.activeFault === 'DISK_FULL') return m.diskPct < 85;
  if (state.activeFault === 'FD_EXHAUSTION') {
    return (m.appProc?.openFiles ?? 0) < (m.appProc?.maxFiles ?? 65535);
  }
  if (state.activeFault === 'SYN_FLOOD') return state.sockStat.tcpInUse < 1000;
  if (state.activeFault === 'CRASHLOOP' || state.activeFault === 'IMAGE_PULL') {
    return state.pods.every((p) => p.status === 'Running');
  }
  if (state.activeFault === 'ARGOCD_DRIFT') {
    return state.argoSync === 'Synced' && state.pods.length >= 3;
  }
  return true;
}

function stripAnsi(str: string): string {
  return str.replace(/\x1b\[[0-9;]*m/g, '');
}

function applyPipes(lines: string[], pipes: string[]): string[] {
  let current = lines;
  for (const pipe of pipes) {
    const p = pipe.trim();
    if (p.startsWith('grep ')) {
      const term = p.slice(5).replace(/^['"]|['"]$/g, '').toLowerCase();
      current = current.filter((l) => stripAnsi(l).toLowerCase().includes(term));
    } else if (p === 'wc -l') {
      current = [String(current.length)];
    } else if (p.startsWith('head')) {
      const m = p.match(/-n\s*(\d+)|-(\d+)/);
      const n = m ? Number(m[1] || m[2]) : 10;
      current = current.slice(0, n);
    } else if (p.startsWith('tail')) {
      const m = p.match(/-n\s*(\d+)|-(\d+)/);
      const n = m ? Number(m[1] || m[2]) : 10;
      current = current.slice(-n);
    }
  }
  return current;
}

export function executeOsCommand(
  state: VirtualOsState,
  rawCmd: string
): { output: string[]; nextState: VirtualOsState; justResolved: boolean } {
  const fullCmd = rawCmd.trim();
  const next: VirtualOsState = {
    ...state,
    processes: state.processes.map((p) => ({
      ...p,
      threadList: p.threadList ? p.threadList.map((t) => ({ ...t })) : undefined,
      fdList: p.fdList ? [...p.fdList] : undefined,
    })),
    files: state.files.map((f) => ({ ...f })),
    logs: [...state.logs],
    dmesg: [...state.dmesg],
    pods: state.pods.map((p) => ({ ...p })),
    sysctl: { ...state.sysctl },
    sockStat: { ...state.sockStat },
  };

  if (!fullCmd) return { output: [], nextState: next, justResolved: false };

  const segments = fullCmd.split('|');
  const cmd = segments[0].trim();
  const pipes = segments.slice(1);
  let out: string[] = [];

  const app = next.processes.find((p) => p.pid === 4821) || next.processes[next.processes.length - 1];
  const degraded = next.activeFault !== 'NONE';

  if (cmd === 'help') {
    out.push(`\x1b[33mNode Role: ${next.nodeKind} (${next.hostname})\x1b[0m`);
    out.push('  Domain CLIs: redis-cli info memory|stats, redis-cli slowlog get 5, kafka-consumer-groups --describe, kafka-topics --describe, pg_stat_activity, db-locks, db-repl-lag, waf-stats, gw-routes, gw-circuits, dns-stats, shipper-status, indexer-status');
    out.push('  OS & K8s:    ps -efL, top -H, free -m, df -h, du -sh /var/*, iostat -xz 1, ss -tulpn, lsof, cat /proc/4821/fd, sysctl -a, kill -9 <PID>, truncate -s 0 <file>, ulimit -n 65535, systemctl restart, kubectl get pods, kubectl rollout undo, argocd app list|diff|sync');
  }

  // Domain-Specific Commands
  else if (cmd.startsWith('redis-cli info memory')) {
    const m = getOsMetrics(next);
    out.push('# Memory');
    out.push(`used_memory_human:${(m.usedMemMb / 1024).toFixed(2)}G`);
    out.push(`maxmemory_human:${(next.totalMemMb / 1024).toFixed(2)}G`);
    out.push(`maxmemory_policy:${degraded ? 'volatile-lru (high pressure)' : 'allkeys-lru'}`);
    out.push(`mem_fragmentation_ratio:${degraded ? '2.45' : '1.08'}`);
  } else if (cmd.startsWith('redis-cli info stats')) {
    out.push('# Stats');
    out.push(`keyspace_hits:${degraded ? '4120' : '948120'}`);
    out.push(`keyspace_misses:${degraded ? '184900' : '49210'}`);
    out.push(`hit_ratio:${degraded ? '2.18%' : '95.07%'}`);
    out.push(`evicted_keys:${degraded ? '142890' : '12'}`);
  } else if (cmd.startsWith('redis-cli slowlog')) {
    out.push(degraded
      ? '1) id=88  duration=412000us  args="GEORADIUS geo:drivers:882681 50km WITHDIST"'
      : '1) id=12  duration=1400us    args="GET session:tok_9821a"');
  } else if (cmd.startsWith('redis-cli latency')) {
    out.push(degraded
      ? 'DIAGNOSTIC: AOF/RDB fork or hot-key scan caused latency spikes up to 420ms.'
      : 'No latency spikes detected. p99 command latency < 1.5ms.');
  } else if (cmd.startsWith('kafka-consumer-groups')) {
    out.push('GROUP            TOPIC            PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG');
    out.push(`sre-consumers    events.stream    0          ${degraded ? '104200' : '894120'}          ${degraded ? '166200' : '894126'}          ${degraded ? '\x1b[31m62000\x1b[0m' : '6'}`);
    out.push(`sre-consumers    events.stream    1          ${degraded ? '98100' : '891002'}          ${degraded ? '180100' : '891008'}          ${degraded ? '\x1b[31m82000\x1b[0m' : '6'}`);
  } else if (cmd.startsWith('kafka-topics')) {
    out.push('Topic: events.stream\tPartitionCount: 32\tReplicationFactor: 3');
    out.push(`\tPartition: 0\tLeader: 1\tReplicas: 1,2,3\tIsr: ${degraded ? '\x1b[31m1,2 (ISR shrink!)\x1b[0m' : '1,2,3'}`);
  } else if (cmd.startsWith('kafka-broker')) {
    out.push(`Broker cluster online (3/3 brokers reachable). ActiveFault=${next.activeFault}`);
  } else if (cmd.startsWith('pg_stat_activity')) {
    const m = getOsMetrics(next);
    out.push(`Active connections: ${degraded ? '99 / 100 (SATURATED)' : '24 / 100 (HEALTHY)'} | CPU: ${m.cpuPct}%`);
    out.push('pid   | state  | wait_event_type | query');
    out.push(`7102  | ${degraded ? 'active' : 'idle'}   | ${degraded ? 'Lock' : 'ClientRead'}      | ${degraded ? 'UPDATE inventory SET stock = stock - 1 WHERE sku_id = ...' : 'SELECT 1'}`);
  } else if (cmd.startsWith('db-locks')) {
    out.push(degraded
      ? '\x1b[31mBLOCKING LOCK: PID 7102 holds AccessExclusiveLock; PID 7108, 7112, 7119 waiting (2850ms)\x1b[0m'
      : 'No blocking lock chains or deadlocks detected.');
  } else if (cmd.startsWith('db-repl-lag')) {
    out.push(`Replica lag: ${degraded ? '\x1b[31m2480 ms (DEGRADED)\x1b[0m' : '8 ms (HEALTHY)'}`);
  } else if (cmd.startsWith('waf-stats')) {
    out.push(`Allowed RPS: ${degraded ? '2100' : '14200'} | 429 Rate-Limited: ${degraded ? '\x1b[31m8940/s\x1b[0m' : '14/s'} | 403 Blocked: 62/s`);
  } else if (cmd.startsWith('waf-rules')) {
    out.push('Rule 101: TokenBucket per-IP (1000 req/min, burst 200) -> ACTIVE');
    out.push('Rule 102: L7 Path Flood & Malformed Payload Guard -> ACTIVE');
  } else if (cmd.startsWith('gw-routes')) {
    out.push('ROUTE                  UPSTREAM_P99   5XX_RATE   TIMEOUT');
    out.push(`/api/v1/*              ${degraded ? '\x1b[31m2450ms\x1b[0m' : '16ms'}         ${degraded ? '\x1b[31m34.2%\x1b[0m' : '0.02%'}      3000ms`);
  } else if (cmd.startsWith('gw-circuits')) {
    out.push(`Circuit [upstream-core]: ${degraded ? '\x1b[31mHALF-OPEN / TRIPPING\x1b[0m' : '\x1b[32mCLOSED (HEALTHY)\x1b[0m'}`);
  } else if (cmd.startsWith('dns-stats')) {
    out.push(`DNS QPS: 48,200 | Cache Hit: ${degraded ? '41.0%' : '96.4%'} | Avg Lookup: ${degraded ? '320ms' : '1.4ms'}`);
  } else if (cmd.startsWith('shipper-status')) {
    const m = getOsMetrics(next);
    out.push(`Buffer Fill: ${degraded || m.diskPct > 85 ? '\x1b[31m98% (BACKPRESSURE)\x1b[0m' : '16% (OK)'} | Flush Rate: 185 MB/s`);
  } else if (cmd.startsWith('indexer-status')) {
    const m = getOsMetrics(next);
    out.push(`Ingest Rate: ${degraded ? '\x1b[31m12 MB/s (THROTTLED)\x1b[0m' : '280 MB/s'} | Merge Queue: ${degraded ? '412' : '3'} | Disk: ${m.diskPct}%`);
  }

  // Standard OS & K8s Commands
  else if (cmd === 'clear') {
    return { output: ['\x1b[2J\x1b[H'], nextState: next, justResolved: false };
  } else if (cmd === 'whoami') {
    out.push('root');
  } else if (cmd === 'hostname') {
    out.push(next.hostname);
  } else if (cmd === 'pwd') {
    out.push('/root');
  } else if (cmd.startsWith('uname')) {
    out.push(cmd.includes('-a') ? next.kernelVersion : 'Linux');
  } else if (cmd === 'uptime') {
    const m = getOsMetrics(next);
    const load1 = (m.cpuPct / 22).toFixed(2);
    out.push(` 14:22:18 up 14 days,  1 user,  load average: ${load1}, 0.42, 0.38`);
  } else if (cmd === 'pstree') {
    out.push('systemd─┬─systemd-resolve');
    out.push('        ├─sshd');
    out.push('        ├─node_exporter───4*[{node_exporter}]');
    out.push(next.activeFault === 'CPU_RUNAWAY'
      ? '        └─app───32*[{app}]───heavy-worker───128*[{heavy-worker}]'
      : '        └─app───32*[{app}]');
  } else if (cmd === 'ps') {
    out.push('  PID TTY          TIME CMD');
    out.push(' 6102 pts/0    00:00:00 bash');
    out.push(' 6145 pts/0    00:00:00 ps');
  } else if (cmd.startsWith('ps ')) {
    const args = cmd.slice(3).trim();
    if (args.includes('aux')) {
      out.push('USER       PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND');
      next.processes.forEach((p) => {
        const memPct = ((p.memMb / next.totalMemMb) * 100).toFixed(1);
        const rss = p.memMb * 1024;
        out.push(`${p.user.padEnd(9)} ${String(p.pid).padStart(5)} ${p.cpuPct.toFixed(1).padStart(4)} ${memPct.padStart(4)} ${String(rss * 2).padStart(7)} ${String(rss).padStart(6)} ?        ${p.state}sl  12:00   1:24 ${p.name}`);
      });
    } else if (args.includes('L')) {
      out.push('UID        PID  PPID   LWP  C NLWP STIME TTY          TIME CMD');
      next.processes.forEach((p) => {
        const threads = p.threadList || [{ lwp: p.pid, name: p.name, cpuPct: p.cpuPct, state: p.state }];
        threads.forEach((t) => {
          out.push(`${p.user.padEnd(9)} ${String(p.pid).padStart(5)}  ${String(p.ppid).padStart(4)}  ${String(t.lwp).padStart(5)}  ${Math.round(t.cpuPct / 5)} ${String(p.threads).padStart(4)} 12:00 ?        00:01:12 ${t.name}`);
        });
      });
    } else {
      out.push('UID        PID  PPID  C STIME TTY          TIME CMD');
      next.processes.forEach((p) => {
        out.push(`${p.user.padEnd(9)} ${String(p.pid).padStart(5)}  ${String(p.ppid).padStart(4)}  ${Math.round(p.cpuPct / 10)} 12:00 ?        00:01:24 ${p.name}`);
      });
    }
  } else if (cmd === 'top' || cmd === 'top -H') {
    const m = getOsMetrics(next);
    out.push(`top - 14:22:20 up 14 days | CPU: ${m.cpuPct}% | Mem: ${m.usedMemMb}/${next.totalMemMb} MB (${m.memPct}%)`);
    out.push('  PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND');
    [...next.processes]
      .sort((a, b) => b.cpuPct - a.cpuPct)
      .forEach((p) => {
        out.push(`${String(p.pid).padStart(5)} ${p.user.padEnd(9)} 20   0  ${String(p.memMb * 2).padStart(6)}M ${String(p.memMb).padStart(6)}M  42M ${p.state}  ${p.cpuPct.toFixed(1).padStart(5)}   ${((p.memMb / next.totalMemMb) * 100).toFixed(1)}   1:24.12 ${p.name.split(' ')[0]}`);
      });
  } else if (cmd.startsWith('cat /proc/') && cmd.includes('/fd')) {
    (app.fdList || []).forEach((fd) => out.push(fd));
  } else if (cmd.startsWith('free')) {
    const m = getOsMetrics(next);
    const avail = next.totalMemMb - m.usedMemMb;
    out.push('               total        used        free   available');
    out.push(`Mem:          ${String(next.totalMemMb).padStart(6)}      ${String(m.usedMemMb).padStart(6)}      ${String(avail).padStart(6)}      ${String(avail + 1200).padStart(6)}`);
  } else if (cmd.startsWith('vmstat')) {
    const m = getOsMetrics(next);
    out.push(' r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa');
    out.push(` ${next.activeFault === 'CPU_RUNAWAY' ? 9 : 1}  ${next.activeFault === 'MEM_LEAK' ? 3 : 0}      0 ${String(next.totalMemMb - m.usedMemMb).padStart(6)} 248M  2.9G    0    0    12    48  420  980 ${Math.round(m.cpuPct * 0.7)} ${Math.round(m.cpuPct * 0.3)} ${100 - m.cpuPct}  0`);
  } else if (cmd.startsWith('iostat')) {
    out.push('Device            r/s     w/s     rkB/s     wkB/s   w_await   %util');
    out.push(`nvme0n1         14.20  ${next.activeFault === 'DISK_FULL' ? '1280.00' : '84.00'}    180.0  ${next.activeFault === 'DISK_FULL' ? '82400.0' : '1420.0'}    ${next.activeFault === 'DISK_FULL' ? '142.10' : '1.80'}   ${next.activeFault === 'DISK_FULL' ? '98.40' : '4.20'}`);
  } else if (cmd.startsWith('df')) {
    const m = getOsMetrics(next);
    out.push('Filesystem      Size  Used Avail Use% Mounted on');
    out.push(`/dev/nvme0n1p1  ${(next.totalDiskMb / 1024).toFixed(0)}G  ${(m.usedDiskMb / 1024).toFixed(1)}G  ${((next.totalDiskMb - m.usedDiskMb) / 1024).toFixed(1)}G  ${m.diskPct}%  /`);
  } else if (cmd.startsWith('du')) {
    next.files.forEach((f) => out.push(`${f.sizeMb >= 1024 ? `${(f.sizeMb / 1024).toFixed(1)}G` : `${f.sizeMb}M`}  ${f.path}`));
  } else if (cmd.startsWith('ss -s')) {
    out.push(`TCP: ${next.sockStat.tcpAlloc} (estab ${next.sockStat.tcpInUse}, timewait ${next.sockStat.tcpTw})`);
  } else if (cmd.startsWith('ss') || cmd.startsWith('netstat')) {
    next.processes.filter((p) => p.port).forEach((p) => {
      out.push(`tcp   LISTEN  0      4096   0.0.0.0:${String(p.port).padEnd(10)} ${p.name.split(' ')[0]}(pid=${p.pid})`);
    });
  } else if (cmd.startsWith('lsof')) {
    out.push('COMMAND           PID  OPEN_FD / LIMIT');
    next.processes.forEach((p) => {
      out.push(`${p.name.split(' ')[0].slice(0, 16).padEnd(16)} ${String(p.pid).padStart(5)}  ${p.openFiles} / ${p.maxFiles}`);
    });
  } else if (cmd.startsWith('dig')) {
    out.push('service.internal.    30  IN  A   10.0.12.4 (1ms)');
  } else if (cmd.startsWith('sysctl -w')) {
    const pair = cmd.slice(9).trim().split('=');
    if (pair.length === 2) {
      next.sysctl[pair[0].trim()] = pair[1].trim();
      out.push(`${pair[0].trim()} = ${pair[1].trim()}`);
    }
  } else if (cmd.startsWith('sysctl')) {
    Object.entries(next.sysctl).forEach(([k, v]) => out.push(`${k} = ${v}`));
  } else if (cmd.startsWith('journalctl')) {
    next.logs.forEach((l) => out.push(l));
  } else if (cmd.startsWith('dmesg')) {
    next.dmesg.forEach((l) => out.push(l));
  } else if (cmd.startsWith('systemctl status')) {
    out.push(`● ${next.serviceName} (${next.nodeKind}) — Active: ${degraded ? `\x1b[31mdegraded (${next.activeFault})\x1b[0m` : '\x1b[32mactive (running)\x1b[0m'}`);
  } else if (cmd.startsWith('kubectl get pods')) {
    out.push('NAME                     READY   STATUS             RESTARTS   IMAGE');
    next.pods.forEach((p) => out.push(`${p.name.padEnd(24)} ${p.ready.padEnd(7)} ${p.status.padEnd(18)} ${String(p.restarts).padEnd(10)} ${p.image}`));
  } else if (cmd.startsWith('kubectl describe pod')) {
    const bad = next.pods.find((p) => p.status !== 'Running') || next.pods[0];
    out.push(`Pod: ${bad.name} | Image: ${bad.image} | Status: ${bad.status} | Restarts: ${bad.restarts}`);
  } else if (cmd.startsWith('kubectl logs')) {
    next.logs.forEach((l) => out.push(l));
  } else if (cmd.startsWith('kubectl rollout undo')) {
    next.pods = createInitialOsState(next.hostname, next.serviceName, next.nodeKind).pods;
    next.argoHealth = 'Healthy';
    out.push('\x1b[32mRolled back deployment to healthy revision v2.3.\x1b[0m');
  } else if (cmd.startsWith('argocd app list')) {
    out.push(`prod-api   Sync=${next.argoSync}   Health=${next.argoHealth}`);
  } else if (cmd.startsWith('argocd app diff')) {
    out.push(next.argoSync === 'OutOfSync' ? '- replicas: 1\n+ replicas: 3' : 'No drift detected.');
  } else if (cmd.startsWith('argocd app sync')) {
    next.pods = createInitialOsState(next.hostname, next.serviceName, next.nodeKind).pods;
    next.argoSync = 'Synced';
    next.argoHealth = 'Healthy';
    out.push('\x1b[32mArgoCD synced cluster with GitOps desired state.\x1b[0m');
  } else if (cmd.startsWith('kill')) {
    const match = cmd.match(/\b(\d+)\b/g);
    const pid = match ? Number(match[match.length - 1]) : NaN;
    if (pid === 1) {
      out.push('\x1b[31mCannot kill PID 1 (systemd).\x1b[0m');
    } else if (next.processes.some((p) => p.pid === pid)) {
      next.processes = next.processes.filter((p) => p.pid !== pid);
      out.push(`\x1b[32mSent SIGKILL to PID ${pid}.\x1b[0m`);
    } else {
      out.push(`kill: (${isNaN(pid) ? '' : pid}) - No such process`);
    }
  } else if (cmd.startsWith('truncate') || cmd.startsWith('rm ')) {
    const targetFile = next.files.find((f) => cmd.includes(f.path));
    if (targetFile) {
      targetFile.sizeMb = 0;
      out.push(`\x1b[32mTruncated ${targetFile.path} to 0 bytes.\x1b[0m`);
    } else {
      out.push('Specify a path from `du -sh /var/*` (e.g. truncate -s 0 /var/log/app.log).');
    }
  } else if (cmd.startsWith('ulimit')) {
    const match = cmd.match(/(\d+)/);
    const newLimit = match ? Number(match[1]) : 65535;
    next.processes = next.processes.map((p) =>
      p.pid === 4821 ? { ...p, maxFiles: newLimit, openFiles: 164, cpuPct: 14.8 } : p
    );
    out.push(`\x1b[32mSet open files limit to ${newLimit}.\x1b[0m`);
  } else if (cmd.startsWith('systemctl restart')) {
    next.processes = next.processes.map((p) =>
      p.pid === 4821 ? { ...p, memMb: 840, cpuPct: 14.8, openFiles: 164, state: 'S' } : p
    );
    out.push(`\x1b[32mRestarted ${next.serviceName}.\x1b[0m`);
  } else {
    out.push(`bash: ${cmd.split(' ')[0]}: command not found (type 'help')`);
  }

  if (pipes.length > 0) {
    out = applyPipes(out, pipes);
  }

  let justResolved = false;
  if (next.activeFault !== 'NONE' && isFaultResolved(next)) {
    next.activeFault = 'NONE';
    justResolved = true;
    out.push('\x1b[32m[SRE VERIFIED] Root cause mitigated!\x1b[0m');
  }

  return { output: out, nextState: next, justResolved };
}