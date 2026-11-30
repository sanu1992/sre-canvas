export type ChaosFault =
  | 'NONE'
  | 'CPU_RUNAWAY'
  | 'MEM_LEAK'
  | 'DISK_FULL'
  | 'FD_EXHAUSTION'
  | 'CRASHLOOP'
  | 'IMAGE_PULL'
  | 'ARGOCD_DRIFT';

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
}

export function createInitialOsState(hostname: string, serviceName: string): VirtualOsState {
  return {
    hostname,
    serviceName,
    totalMemMb: 8192,
    totalDiskMb: 51200,
    baseDiskMb: 12288,
    processes: [
      { pid: 1, ppid: 0, user: 'root', name: 'systemd', threads: 1, cpuPct: 0.2, memMb: 48, openFiles: 64, maxFiles: 65535, state: 'S' },
      { pid: 812, ppid: 1, user: 'root', name: 'sshd', threads: 1, cpuPct: 0.1, memMb: 24, openFiles: 18, maxFiles: 65535, state: 'S', port: 22 },
      { pid: 1420, ppid: 1, user: 'prom', name: 'node_exporter', threads: 4, cpuPct: 0.5, memMb: 62, openFiles: 22, maxFiles: 65535, state: 'S', port: 9100 },
      { pid: 4821, ppid: 1, user: 'app', name: serviceName.replace('.service', ''), threads: 32, cpuPct: 12.4, memMb: 640, openFiles: 142, maxFiles: 65535, state: 'S', port: 8080 },
    ],
    files: [
      { path: '/var/log/app.log', sizeMb: 180 },
      { path: '/var/log/syslog', sizeMb: 95 },
      { path: '/var/spool/mail.queue', sizeMb: 12 },
      { path: '/tmp/cache.bin', sizeMb: 45 },
    ],
    logs: [
      `INFO  ${serviceName}: started listening on 0.0.0.0:8080`,
      `INFO  ${serviceName}: health check /health -> 200 OK`,
    ],
    dmesg: [
      '[    0.000000] Linux version 6.6.14-sre (gcc 13.2.0)',
      '[   12.410211] eth0: link becomes ready',
    ],
    pods: [
      { name: 'api-deploy-7d9f8b-x1a2', ready: '1/1', status: 'Running', restarts: 0, image: 'registry.local/api:v2.3', cpu: '110m', mem: '240Mi' },
      { name: 'api-deploy-7d9f8b-k9p4', ready: '1/1', status: 'Running', restarts: 0, image: 'registry.local/api:v2.3', cpu: '105m', mem: '235Mi' },
      { name: 'api-deploy-7d9f8b-m3q8', ready: '1/1', status: 'Running', restarts: 0, image: 'registry.local/api:v2.3', cpu: '112m', mem: '242Mi' },
    ],
    argoSync: 'Synced',
    argoHealth: 'Healthy',
    activeFault: 'NONE',
  };
}

export function getOsMetrics(state: VirtualOsState) {
  const cpuPct = Math.min(100, Number(state.processes.reduce((s, p) => s + p.cpuPct, 0).toFixed(1)));
  const usedMemMb = Math.min(state.totalMemMb, state.processes.reduce((s, p) => s + p.memMb, 0) + 420);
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
      name: 'log-compressor',
      threads: 128,
      cpuPct: 86.5,
      memMb: 310,
      openFiles: 40,
      maxFiles: 65535,
      state: 'R',
    });
    fresh.logs.push(`WARN  ${state.serviceName}: high request latency (p99=4200ms) due to CPU starvation`);
    return fresh;
  }

  if (fault === 'MEM_LEAK') {
    fresh.activeFault = 'MEM_LEAK';
    fresh.processes = fresh.processes.map((p) =>
      p.pid === 4821 ? { ...p, memMb: 7180, threads: 180, cpuPct: 38.2 } : p
    );
    fresh.dmesg.push('[48120.44] Out of memory: Memory pressure high on PID 4821 (oom_score=940)');
    fresh.logs.push(`ERROR ${state.serviceName}: GC pause 3.8s — heap near OOM limit`);
    return fresh;
  }

  if (fault === 'DISK_FULL') {
    fresh.activeFault = 'DISK_FULL';
    fresh.files = fresh.files.map((f) =>
      f.path === '/var/log/app.log' ? { ...f, sizeMb: 38912 } : f
    );
    fresh.logs.push(`ERROR ${state.serviceName}: write() failed: No space left on device (ENOSPC)`);
    return fresh;
  }

  if (fault === 'FD_EXHAUSTION') {
    fresh.activeFault = 'FD_EXHAUSTION';
    fresh.processes = fresh.processes.map((p) =>
      p.pid === 4821 ? { ...p, openFiles: 1024, maxFiles: 1024, threads: 256, cpuPct: 54.0 } : p
    );
    fresh.logs.push(`ERROR ${state.serviceName}: accept4() failed: Too many open files (EMFILE)`);
    return fresh;
  }

  if (fault === 'CRASHLOOP') {
    fresh.activeFault = 'CRASHLOOP';
    fresh.argoHealth = 'Degraded';
    fresh.pods = fresh.pods.map((pod, idx) =>
      idx === 0
        ? { ...pod, ready: '0/1', status: 'CrashLoopBackOff', restarts: 7, image: 'registry.local/api:v2.4-bad' }
        : pod
    );
    fresh.logs.push('FATAL panic: missing env var DB_POOL_SECRET in release v2.4-bad (exit code 1)');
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
    fresh.logs.push('ERROR kubelet: Failed to pull image "registry.local/api:v2.5-missing": manifest unknown');
    return fresh;
  }

  if (fault === 'ARGOCD_DRIFT') {
    fresh.activeFault = 'ARGOCD_DRIFT';
    fresh.argoSync = 'OutOfSync';
    fresh.argoHealth = 'Degraded';
    fresh.pods = [fresh.pods[0]]; // Drifted from 3 replicas down to 1
    fresh.logs.push('WARN  argocd: Live cluster replicas=1 drifted from GitOps desired replicas=3');
    return fresh;
  }

  return fresh;
}

function isFaultResolved(state: VirtualOsState): boolean {
  const m = getOsMetrics(state);
  if (state.activeFault === 'CPU_RUNAWAY') return !state.processes.some((p) => p.pid === 9104);
  if (state.activeFault === 'MEM_LEAK') return m.memPct < 60;
  if (state.activeFault === 'DISK_FULL') return m.diskPct < 85;
  if (state.activeFault === 'FD_EXHAUSTION') return (m.appProc?.openFiles ?? 0) < (m.appProc?.maxFiles ?? 65535);
  if (state.activeFault === 'CRASHLOOP' || state.activeFault === 'IMAGE_PULL') {
    return state.pods.every((p) => p.status === 'Running');
  }
  if (state.activeFault === 'ARGOCD_DRIFT') {
    return state.argoSync === 'Synced' && state.pods.length >= 3;
  }
  return true;
}

export function executeOsCommand(
  state: VirtualOsState,
  rawCmd: string
): { output: string[]; nextState: VirtualOsState; justResolved: boolean } {
  const cmd = rawCmd.trim();
  const out: string[] = [];
  const next: VirtualOsState = {
    ...state,
    processes: state.processes.map((p) => ({ ...p })),
    files: state.files.map((f) => ({ ...f })),
    logs: [...state.logs],
    dmesg: [...state.dmesg],
    pods: state.pods.map((p) => ({ ...p })),
  };

  if (!cmd) return { output: [], nextState: next, justResolved: false };

  if (cmd === 'help') {
    out.push('\x1b[33mLinux OS Commands:\x1b[0m');
    out.push('  top | ps -efL | free -m | df -h | du -sh /var/*');
    out.push('  lsof | ss -tulpn | journalctl | dmesg | systemctl status');
    out.push('  kill -9 <PID> | truncate -s 0 <path> | ulimit -n 65535 | systemctl restart');
    out.push('\x1b[36mKubernetes & ArgoCD Commands:\x1b[0m');
    out.push('  kubectl get pods           - List pods, status & restarts');
    out.push('  kubectl describe pod       - Inspect pod events & failing image');
    out.push('  kubectl logs               - View container crash logs');
    out.push('  kubectl top pods           - Pod CPU/Memory usage');
    out.push('  kubectl rollout undo       - Rollback bad deployment to v2.3');
    out.push('  argocd app list            - Check GitOps Sync & Health status');
    out.push('  argocd app diff            - Show live vs Git drift');
    out.push('  argocd app sync            - Reconcile cluster with GitOps repo');
  } else if (cmd === 'top') {
    const m = getOsMetrics(next);
    out.push(`top - up 14 days | Tasks: ${next.processes.length} total | CPU: ${m.cpuPct}% | Mem: ${m.usedMemMb}/${next.totalMemMb} MB (${m.memPct}%)`);
    out.push('  PID USER      THR  S  %CPU   MEM(MB)  COMMAND');
    [...next.processes]
      .sort((a, b) => b.cpuPct - a.cpuPct)
      .forEach((p) => {
        out.push(
          `${String(p.pid).padStart(5)} ${p.user.padEnd(9)} ${String(p.threads).padStart(3)}  ${p.state}  ${p.cpuPct.toFixed(1).padStart(5)}  ${String(p.memMb).padStart(8)}  ${p.name}`
        );
      });
  } else if (cmd.startsWith('ps')) {
    out.push('USER       PID  PPID  NLWP STAT  %CPU   MEM(MB) COMMAND');
    next.processes.forEach((p) => {
      out.push(
        `${p.user.padEnd(9)} ${String(p.pid).padStart(4)}  ${String(p.ppid).padStart(4)}  ${String(p.threads).padStart(4)}   ${p.state}   ${p.cpuPct.toFixed(1).padStart(5)}  ${String(p.memMb).padStart(8)} ${p.name}`
      );
    });
  } else if (cmd.startsWith('free')) {
    const m = getOsMetrics(next);
    const avail = next.totalMemMb - m.usedMemMb;
    out.push('               total        used        free   available');
    out.push(`Mem:          ${String(next.totalMemMb).padStart(6)}      ${String(m.usedMemMb).padStart(6)}      ${String(avail).padStart(6)}      ${String(avail).padStart(6)}`);
  } else if (cmd.startsWith('df')) {
    const m = getOsMetrics(next);
    const totalGb = (next.totalDiskMb / 1024).toFixed(0);
    const usedGb = (m.usedDiskMb / 1024).toFixed(1);
    const availGb = ((next.totalDiskMb - m.usedDiskMb) / 1024).toFixed(1);
    const pctColor = m.diskPct >= 90 ? '\x1b[31m' : '';
    out.push('Filesystem      Size  Used Avail Use% Mounted on');
    out.push(`/dev/nvme0n1p1  ${totalGb}G  ${usedGb}G  ${availGb}G  ${pctColor}${m.diskPct}%\x1b[0m  /`);
  } else if (cmd.startsWith('du')) {
    next.files
      .sort((a, b) => b.sizeMb - a.sizeMb)
      .forEach((f) => {
        const sizeStr = f.sizeMb >= 1024 ? `${(f.sizeMb / 1024).toFixed(1)}G` : `${f.sizeMb}M`;
        out.push(`${sizeStr.padStart(6)}  ${f.path}`);
      });
  } else if (cmd.startsWith('lsof')) {
    out.push('COMMAND           PID  OPEN_FD / LIMIT');
    next.processes.forEach((p) => {
      const warn = p.openFiles >= p.maxFiles ? '\x1b[31m (EXHAUSTED!)\x1b[0m' : '';
      out.push(`${p.name.padEnd(16)} ${String(p.pid).padStart(4)}  ${p.openFiles} / ${p.maxFiles}${warn}`);
    });
  } else if (cmd.startsWith('ss')) {
    out.push('Netid State   Recv-Q Send-Q Local Address:Port  Process');
    next.processes
      .filter((p) => p.port)
      .forEach((p) => {
        const recvQ = next.activeFault === 'FD_EXHAUSTION' && p.port === 8080 ? '\x1b[31m128\x1b[0m' : '0';
        out.push(`tcp   LISTEN  ${recvQ.padEnd(6)} 128    0.0.0.0:${String(p.port).padEnd(10)} ${p.name}(pid=${p.pid})`);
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
    out.push(`● ${next.serviceName} - Managed Service`);
    out.push(`   Active: ${statusText}`);
  } else if (cmd.startsWith('kubectl get pods')) {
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
  } else if (cmd.startsWith('kill')) {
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
      p.pid === 4821 ? { ...p, maxFiles: newLimit, openFiles: 142, threads: 32, cpuPct: 12.4 } : p
    );
    out.push(`\x1b[32mUpdated LimitNOFILE=${newLimit} for ${next.serviceName}.\x1b[0m`);
  } else if (cmd.startsWith('systemctl restart')) {
    next.processes = next.processes.map((p) =>
      p.pid === 4821 ? { ...p, memMb: 640, threads: 32, cpuPct: 12.4, openFiles: 142 } : p
    );
    next.logs.push(`INFO  ${next.serviceName}: restarted cleanly — all health checks passing`);
    out.push(`\x1b[32mRestarted ${next.serviceName}.\x1b[0m`);
  } else {
    out.push(`bash: ${cmd}: command not found (type 'help')`);
  }

  let justResolved = false;
  if (next.activeFault !== 'NONE' && isFaultResolved(next)) {
    next.activeFault = 'NONE';
    justResolved = true;
    out.push('\x1b[32m[SRE VERIFIED] Root cause mitigated! Cluster & node metrics healthy.\x1b[0m');
  }

  return { output: out, nextState: next, justResolved };
}