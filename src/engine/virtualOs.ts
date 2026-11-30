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

export function createInitialOsState(hostname: string, serviceName: string): VirtualOsState {
  const cleanName = serviceName.replace('.service', '');
  return {
    hostname,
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
      { pid: 482, ppid: 1, user: 'systemd-resolve', name: '/lib/systemd/systemd-resolved', threads: 1, cpuPct: 0.1, memMb: 24, openFiles: 18, maxFiles: 65535, state: 'S', port: 53, fdList: ['3 -> socket:[udp 127.0.0.53:53]', '4 -> socket:[tcp 127.0.0.53:53]'] },
      { pid: 812, ppid: 1, user: 'root', name: '/usr/sbin/sshd -D', threads: 1, cpuPct: 0.1, memMb: 24, openFiles: 18, maxFiles: 65535, state: 'S', port: 22, fdList: ['3 -> socket:[tcp 0.0.0.0:22]'] },
      { pid: 1420, ppid: 1, user: 'prom', name: '/usr/bin/node_exporter --collector.procfs=/proc', threads: 4, cpuPct: 0.5, memMb: 62, openFiles: 22, maxFiles: 65535, state: 'S', port: 9100, fdList: ['3 -> socket:[tcp 0.0.0.0:9100]'] },
      {
        pid: 4821,
        ppid: 1,
        user: 'app',
        name: `/opt/bin/${cleanName} --config=/etc/${cleanName}.yaml`,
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
          '5 -> anon_inode:[eventfd]',
          '6 -> socket:[tcp 10.0.12.4:48122->10.0.8.2:5432 (ESTABLISHED)]',
          '7 -> socket:[tcp 10.0.12.4:48124->10.0.8.2:5432 (ESTABLISHED)]',
          '8 -> socket:[tcp 10.0.12.4:38901->10.0.9.4:6379 (ESTABLISHED)]',
        ],
        threadList: [
          { lwp: 4821, name: `${cleanName}:main`, cpuPct: 2.1, state: 'S' },
          { lwp: 4822, name: `${cleanName}:tokio-rt-0`, cpuPct: 3.4, state: 'S' },
          { lwp: 4823, name: `${cleanName}:tokio-rt-1`, cpuPct: 3.1, state: 'S' },
          { lwp: 4824, name: `${cleanName}:tokio-rt-2`, cpuPct: 2.8, state: 'S' },
          { lwp: 4825, name: `${cleanName}:tokio-rt-3`, cpuPct: 3.4, state: 'S' },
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
      `INFO  systemd[1]: Started ${serviceName}.`,
      `INFO  ${serviceName}: Epoll event loop initialized with 32 async workers.`,
      `INFO  ${serviceName}: Established connection pool to DB (min=10, max=100, idle=15).`,
      `INFO  ${serviceName}: Listening on 0.0.0.0:8080 (TCP backlog=4096).`,
    ],
    dmesg: [
      '[    0.000000] Linux version 6.6.14-sre-hyperscale (gcc 13.2.0)',
      '[    1.240112] TCP: Hash tables configured (established 262144 bind 262144)',
      '[    2.410211] eth0: NIC Link is Up 10000 Mbps Full Duplex, Flow Control: None',
      '[   14.882012] systemd[1]: Reached target Network is Online.',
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
  const fresh = createInitialOsState(state.hostname, state.serviceName);
  if (fault === 'NONE') return fresh;

  if (fault === 'CPU_RUNAWAY') {
    fresh.activeFault = 'CPU_RUNAWAY';
    fresh.processes.push({
      pid: 9104,
      ppid: 4821,
      user: 'app',
      name: '/usr/local/bin/log-compressor --threads=128 --gzip',
      threads: 128,
      cpuPct: 88.5,
      memMb: 420,
      openFiles: 44,
      maxFiles: 65535,
      state: 'R',
      threadList: Array.from({ length: 8 }).map((_, i) => ({
        lwp: 9104 + i,
        name: `log-compressor:${i}`,
        cpuPct: 11.2,
        state: 'R',
      })),
    });
    fresh.logs.push(`WARN  ${state.serviceName}: thread pool starvation detected; scheduler runqueue latency > 1800ms`);
    return fresh;
  }

  if (fault === 'MEM_LEAK') {
    fresh.activeFault = 'MEM_LEAK';
    fresh.processes = fresh.processes.map((p) =>
      p.pid === 4821
        ? {
            ...p,
            memMb: 15480,
            cpuPct: 42.0,
            state: 'D',
            threadList: [
              { lwp: 4821, name: 'app:gc-concurrent', cpuPct: 22.0, state: 'R' },
              { lwp: 4822, name: 'app:gc-marker', cpuPct: 18.0, state: 'R' },
            ],
          }
        : p
    );
    fresh.dmesg.push('[48120.44] Out of memory: Kill process 4821 (app) score 964 or sacrifice child');
    fresh.logs.push(`ERROR ${state.serviceName}: OutOfMemoryError: Java/Go heap exhausted; major GC STW pause 4200ms`);
    return fresh;
  }

  if (fault === 'DISK_FULL') {
    fresh.activeFault = 'DISK_FULL';
    fresh.files = fresh.files.map((f) =>
      f.path === '/var/log/app.log' ? { ...f, sizeMb: 76800 } : f
    );
    fresh.dmesg.push('[3184.22] EXT4-fs (nvme0n1p1): error: no free blocks in group');
    fresh.logs.push(`ERROR ${state.serviceName}: write(/var/log/app.log): No space left on device (ENOSPC, errno 28)`);
    return fresh;
  }

  if (fault === 'FD_EXHAUSTION') {
    fresh.activeFault = 'FD_EXHAUSTION';
    fresh.processes = fresh.processes.map((p) =>
      p.pid === 4821
        ? {
            ...p,
            openFiles: 1024,
            maxFiles: 1024,
            cpuPct: 62.0,
            fdList: Array.from({ length: 25 }).map((_, i) => `${i + 9} -> socket:[tcp 10.0.12.4:8080->10.0.2.${i}:3910${i} (CLOSE_WAIT)]`),
          }
        : p
    );
    fresh.sysctl['fs.file-nr'] = '1024 0 1024';
    fresh.logs.push(`ERROR ${state.serviceName}: accept4(3): Too many open files (EMFILE, errno 24)`);
    return fresh;
  }

  if (fault === 'SYN_FLOOD') {
    fresh.activeFault = 'SYN_FLOOD';
    fresh.sockStat.tcpInUse = 4096;
    fresh.sockStat.tcpTw = 8192;
    fresh.dmesg.push('[9128.44] TCP: request_sock_TCP: Possible SYN flooding on port 8080. Dropping request.');
    fresh.logs.push(`WARN  ${state.serviceName}: SYN queue full (4096/4096); TCP syncookies sent`);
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
    fresh.logs.push('FATAL panic: DB_POOL_SECRET missing in release v2.4-bad (exit code 1, SIGABRT)');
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
    fresh.logs.push('ERROR kubelet: Failed to pull image "registry.local/api:v2.5-missing": 404 Not Found');
    return fresh;
  }

  if (fault === 'ARGOCD_DRIFT') {
    fresh.activeFault = 'ARGOCD_DRIFT';
    fresh.argoSync = 'OutOfSync';
    fresh.argoHealth = 'Degraded';
    fresh.pods = [fresh.pods[0]];
    fresh.logs.push('WARN  argocd: Replicas drifted from GitOps desired count 3 down to 1 in live cluster');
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

  // ==========================================
  // HELP & SRE CHEAT SHEET
  // ==========================================
  if (cmd === 'help') {
    out.push('\x1b[33m--- PROCESS & THREAD INSPECTION ---\x1b[0m');
    out.push('  ps | ps aux | ps -ef | ps -elf | ps -efL | pstree');
    out.push('  top | top -H (thread breakdown) | pidstat 1');
    out.push('  cat /proc/<PID>/status | cat /proc/<PID>/fd | lsof -p <PID>');
    out.push('\x1b[33m--- MEMORY, CPU & DISK I/O ---\x1b[0m');
    out.push('  free -m | cat /proc/meminfo | vmstat 1 | uptime');
    out.push('  df -h | du -sh /var/* | iostat -xz 1');
    out.push('\x1b[33m--- NETWORK, SOCKETS & CONNS ---\x1b[0m');
    out.push('  ss -tulpn | ss -s | netstat -ant | cat /proc/net/sockstat');
    out.push('  ip addr | ip route | conntrack -S | ping -c 3 <host>');
    out.push('  dig <host> | nslookup <host> | curl -I http://127.0.0.1:8080/health');
    out.push('\x1b[33m--- KERNEL & SYSTEMD ---\x1b[0m');
    out.push('  sysctl -a | sysctl -w <key>=<val> | dmesg -T | journalctl -n 20');
    out.push('  strace -p <PID> | systemctl status/restart <svc>');
    out.push('\x1b[33m--- REMEDIATION ---\x1b[0m');
    out.push('  kill -9 <PID> | truncate -s 0 <path> | ulimit -n 65535');
    out.push('  kubectl get pods | kubectl describe pod | kubectl rollout undo');
    out.push('  argocd app list | argocd app diff | argocd app sync');
  }

  // ==========================================
  // PROCESSES & THREADS
  // ==========================================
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
    const load5 = (m.cpuPct / 26).toFixed(2);
    out.push(` 14:22:18 up 14 days,  4:12,  1 user,  load average: ${load1}, ${load5}, 0.42`);
  } else if (cmd === 'pstree') {
    out.push('systemd─┬─systemd-resolve');
    out.push('        ├─sshd');
    out.push('        ├─node_exporter───4*[{node_exporter}]');
    if (next.activeFault === 'CPU_RUNAWAY') {
      out.push('        ├─app───32*[{app}]───log-compressor───128*[{log-compresso}]');
    } else {
      out.push('        └─app───32*[{app}]');
    }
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
        const vsz = rss * 2;
        out.push(
          `${p.user.padEnd(9)} ${String(p.pid).padStart(5)} ${p.cpuPct.toFixed(1).padStart(4)} ${memPct.padStart(4)} ${String(vsz).padStart(7)} ${String(rss).padStart(6)} ?        ${p.state}sl  12:00   1:24 ${p.name}`
        );
      });
    } else if (args.includes('L')) {
      // Thread Breakdown (LWP)
      out.push('UID        PID  PPID   LWP  C NLWP STIME TTY          TIME CMD');
      next.processes.forEach((p) => {
        const threads = p.threadList || [
          { lwp: p.pid, name: p.name, cpuPct: p.cpuPct, state: p.state },
        ];
        threads.forEach((t) => {
          out.push(
            `${p.user.padEnd(9)} ${String(p.pid).padStart(5)}  ${String(p.ppid).padStart(4)}  ${String(t.lwp).padStart(5)}  ${Math.round(t.cpuPct / 5)} ${String(p.threads).padStart(4)} 12:00 ?        00:01:12 ${t.name}`
          );
        });
        if (p.threads > threads.length) {
          out.push(`          ... (${p.threads - threads.length} additional active worker LWPs)`);
        }
      });
    } else if (args.includes('l')) {
      out.push('F S UID        PID  PPID  C PRI  NI ADDR SZ WCHAN  STIME TTY          TIME CMD');
      next.processes.forEach((p) => {
        const sz = Math.round(p.memMb * 256);
        out.push(
          `4 ${p.state} ${p.user.padEnd(9)} ${String(p.pid).padStart(5)}  ${String(p.ppid).padStart(4)}  ${Math.round(p.cpuPct / 10)}  80   0 - ${String(sz).padStart(6)} ep_pol 12:00 ?        00:01:24 ${p.name}`
        );
      });
    } else {
      out.push('UID        PID  PPID  C STIME TTY          TIME CMD');
      next.processes.forEach((p) => {
        out.push(
          `${p.user.padEnd(9)} ${String(p.pid).padStart(5)}  ${String(p.ppid).padStart(4)}  ${Math.round(p.cpuPct / 10)} 12:00 ?        00:01:24 ${p.name}`
        );
      });
    }
  } else if (cmd === 'top' || cmd === 'top -H') {
    const isThreadMode = cmd.includes('-H');
    const m = getOsMetrics(next);
    out.push(`top - 14:22:20 up 14 days, Tasks: ${isThreadMode ? '164 threads' : `${next.processes.length} procs`}, 1 running, 163 sleeping`);
    out.push(`%Cpu(s): ${(m.cpuPct * 0.7).toFixed(1)} us, ${(m.cpuPct * 0.3).toFixed(1)} sy,  0.0 ni, ${(100 - m.cpuPct).toFixed(1)} id,  0.4 wa`);
    out.push(`MiB Mem : ${next.totalMemMb} total, ${next.totalMemMb - m.usedMemMb} free, ${m.usedMemMb} used,  3200 buff/cache`);
    out.push('');
    if (isThreadMode) {
      out.push('    PID    LWP USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND');
      next.processes.forEach((p) => {
        const tList = p.threadList || [{ lwp: p.pid, name: p.name, cpuPct: p.cpuPct, state: p.state }];
        tList.forEach((t) => {
          out.push(
            `${String(p.pid).padStart(7)} ${String(t.lwp).padStart(6)} ${p.user.padEnd(9)} 20   0  ${String(p.memMb * 2).padStart(6)}M ${String(p.memMb).padStart(6)}M  42M ${t.state}  ${t.cpuPct.toFixed(1).padStart(5)}   ${((p.memMb / next.totalMemMb) * 100).toFixed(1)}   1:14.20 ${t.name}`
          );
        });
      });
    } else {
      out.push('  PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND');
      [...next.processes]
        .sort((a, b) => b.cpuPct - a.cpuPct)
        .forEach((p) => {
          out.push(
            `${String(p.pid).padStart(5)} ${p.user.padEnd(9)} 20   0  ${String(p.memMb * 2).padStart(6)}M ${String(p.memMb).padStart(6)}M  42M ${p.state}  ${p.cpuPct.toFixed(1).padStart(5)}   ${((p.memMb / next.totalMemMb) * 100).toFixed(1)}   1:24.12 ${p.name.split(' ')[0]}`
          );
        });
    }
  } else if (cmd.startsWith('pidstat')) {
    out.push('Linux 6.6.14 (sre-node)   11/30/2026   _x86_64_  (8 CPU)');
    out.push('');
    out.push('14:23:01      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command');
    next.processes.forEach((p) => {
      out.push(
        `14:23:02     1000     ${String(p.pid).padStart(5)}   ${(p.cpuPct * 0.75).toFixed(2)}    ${(p.cpuPct * 0.25).toFixed(2)}    0.00    0.04   ${p.cpuPct.toFixed(2).padStart(6)}     2  ${p.name.split(' ')[0]}`
      );
    });
  }

  // ==========================================
  // /proc FS & STRACE
  // ==========================================
  else if (cmd.startsWith('cat /proc/') && cmd.includes('/status')) {
    out.push(`Name:   ${app.name.split(' ')[0]}`);
    out.push(`State:  ${app.state} (${app.state === 'R' ? 'running' : 'sleeping'})`);
    out.push(`Tgid:   ${app.pid}`);
    out.push(`Pid:    ${app.pid}`);
    out.push(`PPid:   ${app.ppid}`);
    out.push(`Threads:${app.threads}`);
    out.push(`VmPeak: ${app.memMb * 1024 * 2} kB`);
    out.push(`VmSize: ${app.memMb * 1024 * 2} kB`);
    out.push(`VmRSS:  ${app.memMb * 1024} kB`);
    out.push(`voluntary_ctxt_switches:   48102`);
    out.push(`nonvoluntary_ctxt_switches:${next.activeFault === 'CPU_RUNAWAY' ? '98124' : '142'}`);
  } else if (cmd.startsWith('cat /proc/') && cmd.includes('/fd') || cmd.startsWith('ls -l /proc/') && cmd.includes('/fd')) {
    out.push(`total ${app.fdList?.length || 8}`);
    (app.fdList || []).forEach((fd) => {
      out.push(`lrwx------ 1 app app 64 Nov 30 14:00 ${fd}`);
    });
  } else if (cmd.startsWith('strace')) {
    out.push(`strace: Process ${app.pid} attached`);
    out.push('epoll_wait(4, [{events=EPOLLIN, data={u32=6, u64=6}}], 128, 100) = 1');
    out.push('recvfrom(6, "GET /health HTTP/1.1\\r\\nHost: lo"..., 4096, 0, NULL, NULL) = 84');
    out.push('write(1, "[INFO] HTTP 200 /health OK\\n", 27) = 27');
    out.push('sendto(6, "HTTP/1.1 200 OK\\r\\nContent-Length"..., 98, 0, NULL, 0) = 98');
    out.push('epoll_wait(4, {}, 128, 100) = 0');
  }

  // ==========================================
  // MEMORY, I/O & VMSTAT
  // ==========================================
  else if (cmd.startsWith('free')) {
    const m = getOsMetrics(next);
    const avail = next.totalMemMb - m.usedMemMb;
    out.push('               total        used        free      shared  buff/cache   available');
    out.push(`Mem:          ${String(next.totalMemMb).padStart(6)}      ${String(m.usedMemMb).padStart(6)}      ${String(avail).padStart(6)}          18        3200      ${String(avail + 1200).padStart(6)}`);
    out.push('Swap:          4096           0        4096');
  } else if (cmd === 'cat /proc/meminfo') {
    const m = getOsMetrics(next);
    out.push(`MemTotal:       ${next.totalMemMb * 1024} kB`);
    out.push(`MemFree:        ${(next.totalMemMb - m.usedMemMb) * 1024} kB`);
    out.push(`MemAvailable:   ${(next.totalMemMb - m.usedMemMb + 1200) * 1024} kB`);
    out.push(`Buffers:          248102 kB`);
    out.push(`Cached:          2951892 kB`);
    out.push(`Active(anon):   ${m.usedMemMb * 800} kB`);
    out.push(`Inactive(anon): ${m.usedMemMb * 200} kB`);
    out.push(`Dirty:                48 kB`);
    out.push(`Writeback:             0 kB`);
    out.push(`AnonPages:      ${m.usedMemMb * 900} kB`);
  } else if (cmd.startsWith('vmstat')) {
    const m = getOsMetrics(next);
    out.push('procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----');
    out.push(' r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st');
    const r = next.activeFault === 'CPU_RUNAWAY' ? 9 : 1;
    const b = next.activeFault === 'MEM_LEAK' ? 3 : 0;
    out.push(
      ` ${r}  ${b}      0 ${String(next.totalMemMb - m.usedMemMb).padStart(6)} 248M  2.9G    0    0    12    48  ${Math.round(m.cpuPct * 25)} ${Math.round(m.cpuPct * 40)} ${Math.round(m.cpuPct * 0.7)} ${Math.round(m.cpuPct * 0.3)} ${100 - m.cpuPct}  0  0`
    );
  } else if (cmd.startsWith('iostat')) {
    out.push('Linux 6.6.14 (sre-node)   11/30/2026   _x86_64_  (8 CPU)');
    out.push('');
    out.push('Device            r/s     w/s     rkB/s     wkB/s   rrqm/s   wrqm/s  %rrqm  %wrqm r_await w_await aqu-sz  %util');
    const util = next.activeFault === 'DISK_FULL' ? '98.40' : '4.20';
    out.push(`nvme0n1         14.20  ${next.activeFault === 'DISK_FULL' ? '1280.00' : '84.00'}    180.0  ${next.activeFault === 'DISK_FULL' ? '82400.0' : '1420.0'}     0.00     8.20   0.00   8.90    0.42    ${next.activeFault === 'DISK_FULL' ? '142.10' : '1.80'}   ${next.activeFault === 'DISK_FULL' ? '18.4' : '0.1'}  ${util}`);
  } else if (cmd.startsWith('df')) {
    const m = getOsMetrics(next);
    const totalGb = (next.totalDiskMb / 1024).toFixed(0);
    const usedGb = (m.usedDiskMb / 1024).toFixed(1);
    const availGb = ((next.totalDiskMb - m.usedDiskMb) / 1024).toFixed(1);
    const pctColor = m.diskPct >= 90 ? '\x1b[31m' : '';
    out.push('Filesystem      Size  Used Avail Use% Mounted on');
    out.push(`/dev/nvme0n1p1  ${totalGb}G  ${usedGb}G  ${availGb}G  ${pctColor}${m.diskPct}%\x1b[0m  /`);
    out.push('tmpfs           7.8G     0  7.8G   0% /dev/shm');
  } else if (cmd.startsWith('du')) {
    next.files
      .sort((a, b) => b.sizeMb - a.sizeMb)
      .forEach((f) => {
        const sizeStr = f.sizeMb >= 1024 ? `${(f.sizeMb / 1024).toFixed(1)}G` : `${f.sizeMb}M`;
        out.push(`${sizeStr.padStart(6)}  ${f.path}`);
      });
  }

  // ==========================================
  // NETWORKING, SOCKETS & CONNS
  // ==========================================
  else if (cmd.startsWith('ss -s')) {
    out.push(`Total: 482`);
    out.push(`TCP:   ${next.sockStat.tcpAlloc} (estab ${next.sockStat.tcpInUse}, closed 12, orphaned ${next.sockStat.tcpOrphan}, timewait ${next.sockStat.tcpTw})`);
    out.push(`RAW 0, UDP 8, ICMP 0`);
  } else if (cmd.startsWith('ss') || cmd.startsWith('netstat')) {
    out.push('Netid State   Recv-Q Send-Q Local Address:Port  Peer Address:Port Process');
    next.processes
      .filter((p) => p.port)
      .forEach((p) => {
        const recvQ = next.activeFault === 'FD_EXHAUSTION' && p.port === 8080 ? '\x1b[31m1024\x1b[0m' : '0';
        out.push(`tcp   LISTEN  ${recvQ.padEnd(6)} 4096   0.0.0.0:${String(p.port).padEnd(10)} 0.0.0.0:*       users:(("${p.name.split(' ')[0]}",pid=${p.pid},fd=3))`);
      });
    out.push(`tcp   ESTAB   0      0      10.0.12.4:48122     10.0.8.2:5432     users:(("app",pid=4821,fd=6))`);
    out.push(`tcp   ESTAB   0      0      10.0.12.4:38901     10.0.9.4:6379     users:(("app",pid=4821,fd=8))`);
    if (next.activeFault === 'FD_EXHAUSTION') {
      out.push(`\x1b[31mtcp   CLOSE_WAIT 84  0      10.0.12.4:8080      10.0.2.14:39102   users:(("app",pid=4821,fd=1023))\x1b[0m`);
    }
  } else if (cmd === 'cat /proc/net/sockstat') {
    out.push(`sockets: used ${next.sockStat.tcpAlloc + 18}`);
    out.push(`TCP: inuse ${next.sockStat.tcpInUse} orphan ${next.sockStat.tcpOrphan} tw ${next.sockStat.tcpTw} alloc ${next.sockStat.tcpAlloc} mem ${next.sockStat.tcpMemPages}`);
    out.push(`UDP: inuse 4 mem 2`);
  } else if (cmd.startsWith('ip addr') || cmd === 'ifconfig') {
    out.push('1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN');
    out.push('    inet 127.0.0.1/8 scope host lo');
    out.push(`2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 9000 qdisc mq state UP qlen 1000`);
    out.push(`    inet 10.0.12.4/24 brd 10.0.12.255 scope global dynamic eth0`);
    out.push('    RX: bytes 842918290 (842.9 MB)  TX: bytes 1294819280 (1.2 GB)');
  } else if (cmd.startsWith('ip route')) {
    out.push('default via 10.0.12.1 dev eth0 proto dhcp src 10.0.12.4 metric 100');
    out.push('10.0.12.0/24 dev eth0 proto kernel scope link src 10.0.12.4');
  } else if (cmd.startsWith('conntrack')) {
    out.push(`cpu=0  found=4812 invalid=0 ignore=142 insert=4812 insert_failed=0 drop=0 early_drop=0 error=0 search_restart=0`);
  } else if (cmd.startsWith('ping')) {
    out.push('PING 10.0.12.1 (10.0.12.1) 56(84) bytes of data.');
    out.push('64 bytes from 10.0.12.1: icmp_seq=1 ttl=64 time=0.182 ms');
    out.push('64 bytes from 10.0.12.1: icmp_seq=2 ttl=64 time=0.174 ms');
    out.push('--- 10.0.12.1 ping statistics --- 2 packets transmitted, 2 received, 0% packet loss');
  } else if (cmd.startsWith('dig') || cmd.startsWith('nslookup')) {
    out.push('; <<>> DiG 9.18.18-0ubuntu0.22.04.1-Ubuntu <<>> service.internal');
    out.push(';; ANSWER SECTION:');
    out.push('service.internal.    30  IN  A   10.0.12.4');
    out.push(';; Query time: 1 msec');
    out.push(';; SERVER: 127.0.0.53#53(127.0.0.53) (UDP)');
  } else if (cmd.startsWith('curl')) {
    out.push('HTTP/1.1 200 OK');
    out.push('Content-Type: application/json');
    out.push('Date: Mon, 30 Nov 2026 14:24:00 GMT');
    out.push('{"status":"healthy","uptime_seconds":1209600,"version":"v2.3"}');
  } else if (cmd.startsWith('lsof')) {
    out.push('COMMAND           PID  OPEN_FD / LIMIT');
    next.processes.forEach((p) => {
      const warn = p.openFiles >= p.maxFiles ? '\x1b[31m (EXHAUSTED!)\x1b[0m' : '';
      out.push(`${p.name.split(' ')[0].slice(0, 16).padEnd(16)} ${String(p.pid).padStart(5)}  ${p.openFiles} / ${p.maxFiles}${warn}`);
    });
  }

  // ==========================================
  // KERNEL SYSCTL & LOGS
  // ==========================================
  else if (cmd.startsWith('sysctl -w')) {
    const pair = cmd.slice(9).trim().split('=');
    if (pair.length === 2) {
      const k = pair[0].trim();
      const v = pair[1].trim();
      next.sysctl[k] = isNaN(Number(v)) ? v : Number(v);
      out.push(`${k} = ${v}`);
    } else {
      out.push('Usage: sysctl -w <key>=<value>');
    }
  } else if (cmd.startsWith('sysctl')) {
    Object.entries(next.sysctl).forEach(([k, v]) => {
      out.push(`${k} = ${v}`);
    });
  } else if (cmd.startsWith('journalctl')) {
    next.logs.forEach((line) => out.push(line));
  } else if (cmd.startsWith('dmesg')) {
    next.dmesg.forEach((line) => out.push(line));
  } else if (cmd.startsWith('systemctl status')) {
    const healthy = next.activeFault === 'NONE';
    const statusText = healthy
      ? '\x1b[32mactive (running)\x1b[0m'
      : `\x1b[31mdegraded (${next.activeFault})\x1b[0m`;
    out.push(`● ${next.serviceName} - Managed Production Service`);
    out.push(`     Loaded: loaded (/etc/systemd/system/${next.serviceName}; enabled)`);
    out.push(`     Active: ${statusText} since Mon 2026-11-16 09:00:00 UTC`);
    out.push(`   Main PID: 4821 (${app.name.split(' ')[0]})`);
    out.push(`      Tasks: ${app.threads} (limit: 4915)`);
    out.push(`     Memory: ${app.memMb}M`);
    out.push(`        CPU: ${app.cpuPct}%`);
  }

  // ==========================================
  // KUBERNETES & ARGOCD
  // ==========================================
  else if (cmd.startsWith('kubectl get pods') || cmd.startsWith('kubectl get po')) {
    out.push('NAME                     READY   STATUS             RESTARTS   IMAGE');
    next.pods.forEach((p) => {
      const color = p.status === 'Running' ? '\x1b[32m' : '\x1b[31m';
      out.push(`${p.name.padEnd(24)} ${p.ready.padEnd(7)} ${color}${p.status.padEnd(18)}\x1b[0m ${String(p.restarts).padEnd(10)} ${p.image}`);
    });
  } else if (cmd.startsWith('kubectl top pods')) {
    out.push('NAME                     CPU(cores)   MEMORY(bytes)');
    next.pods.forEach((p) => {
      out.push(`${p.name.padEnd(24)} ${p.cpu.padEnd(12)} ${p.mem}`);
    });
  } else if (cmd.startsWith('kubectl describe pod')) {
    const bad = next.pods.find((p) => p.status !== 'Running') || next.pods[0];
    out.push(`Name:   ${bad.name}`);
    out.push(`Image:  ${bad.image}`);
    out.push(`Status: ${bad.status} (Restarts: ${bad.restarts})`);
    out.push(`Events: ${bad.status === 'Running' ? 'Normal  Started  Started container api' : `Warning BackOff  ${next.logs[next.logs.length - 1]}`}`);
  } else if (cmd.startsWith('kubectl logs')) {
    next.logs.forEach((line) => out.push(line));
  } else if (cmd.startsWith('kubectl rollout undo')) {
    next.pods = createInitialOsState(next.hostname, next.serviceName).pods;
    next.argoHealth = 'Healthy';
    out.push('\x1b[32mdeployment.apps/api-deploy rolled back to revision 12 (registry.local/api:v2.3).\x1b[0m');
  } else if (cmd.startsWith('argocd app list')) {
    const syncColor = next.argoSync === 'Synced' ? '\x1b[32m' : '\x1b[31m';
    const healthColor = next.argoHealth === 'Healthy' ? '\x1b[32m' : '\x1b[31m';
    out.push('NAME           CLUSTER          NAMESPACE   STATUS      HEALTH');
    out.push(`prod-api       in-cluster       production  ${syncColor}${next.argoSync.padEnd(11)}\x1b[0m ${healthColor}${next.argoHealth}\x1b[0m`);
  } else if (cmd.startsWith('argocd app diff')) {
    if (next.argoSync === 'OutOfSync') {
      out.push('===== apps/Deployment production/api-deploy =====');
      out.push('\x1b[31m- replicas: 1  (live cluster drift)\x1b[0m');
      out.push('\x1b[32m+ replicas: 3  (gitops-repo/prod/deployment.yaml)\x1b[0m');
    } else {
      out.push('No drift detected. Live cluster matches GitOps repository.');
    }
  } else if (cmd.startsWith('argocd app sync')) {
    next.pods = createInitialOsState(next.hostname, next.serviceName).pods;
    next.argoSync = 'Synced';
    next.argoHealth = 'Healthy';
    out.push('\x1b[32mArgoCD reconciled prod-api with GitOps repo (3/3 pods Running, Synced & Healthy).\x1b[0m');
  }

  // ==========================================
  // REMEDIATIONS & FIXES
  // ==========================================
  else if (cmd.startsWith('kill')) {
    const match = cmd.match(/\b(\d+)\b/g);
    const pid = match ? Number(match[match.length - 1]) : NaN;
    if (pid === 1) {
      out.push('\x1b[31mCannot kill PID 1 (systemd).\x1b[0m');
    } else if (next.processes.some((p) => p.pid === pid)) {
      next.processes = next.processes.filter((p) => p.pid !== pid);
      out.push(`\x1b[32mSent SIGKILL to PID ${pid}. Process terminated.\x1b[0m`);
    } else {
      out.push(`kill: (${isNaN(pid) ? '' : pid}) - No such process`);
    }
  } else if (cmd.startsWith('truncate') || cmd.startsWith('rm ')) {
    const targetFile = next.files.find((f) => cmd.includes(f.path));
    if (targetFile) {
      targetFile.sizeMb = 0;
      out.push(`\x1b[32mTruncated ${targetFile.path} to 0 bytes. Disk space reclaimed.\x1b[0m`);
    } else {
      out.push('File not found. Run "du -sh /var/*" to see file paths.');
    }
  } else if (cmd.startsWith('ulimit')) {
    const match = cmd.match(/(\d+)/);
    const newLimit = match ? Number(match[1]) : 65535;
    next.processes = next.processes.map((p) =>
      p.pid === 4821 ? { ...p, maxFiles: newLimit, openFiles: 164, threads: 32, cpuPct: 14.8 } : p
    );
    next.sysctl['fs.file-nr'] = `164 0 ${newLimit}`;
    out.push(`\x1b[32mUpdated LimitNOFILE=${newLimit} for ${next.serviceName}.\x1b[0m`);
  } else if (cmd.startsWith('systemctl restart')) {
    next.processes = next.processes.map((p) =>
      p.pid === 4821 ? { ...p, memMb: 840, threads: 32, cpuPct: 14.8, openFiles: 164, state: 'S' } : p
    );
    next.logs.push(`INFO  ${next.serviceName}: restarted cleanly — all health checks passing`);
    out.push(`\x1b[32mRestarted ${next.serviceName}.\x1b[0m`);
  } else {
    out.push(`bash: ${cmd.split(' ')[0]}: command not found (type 'help' for Senior SRE commands)`);
  }

  if (pipes.length > 0) {
    out = applyPipes(out, pipes);
  }

  let justResolved = false;
  if (next.activeFault !== 'NONE' && isFaultResolved(next)) {
    next.activeFault = 'NONE';
    justResolved = true;
    out.push('\x1b[32m[SRE VERIFIED] Root cause mitigated! Host & kernel returned to baseline.\x1b[0m');
  }

  return { output: out, nextState: next, justResolved };
}