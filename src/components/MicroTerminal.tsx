import { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import type { IncidentState } from '../engine/validator';
import {
  createInitialOsState,
  executeOsCommand,
  getOsMetrics,
  injectOsFault,
  type ChaosFault,
  type VirtualOsState,
} from '../engine/virtualOs';

interface Props {
  nodeId: string;
  nodeLabel: string;
  incident: IncidentState;
  onResolveIncident: () => void;
  onClose: () => void;
}

export function MicroTerminal({
  nodeId,
  nodeLabel,
  incident,
  onResolveIncident,
  onClose,
}: Props) {
  const termContainerRef = useRef<HTMLDivElement | null>(null);
  const termInstanceRef = useRef<Terminal | null>(null);
  const serviceName = incident.scenario.serviceName;

  const [osState, setOsState] = useState<VirtualOsState>(() => {
    const base = createInitialOsState(nodeId, serviceName);
    if (incident.active && !incident.resolved && nodeId === incident.faultyNodeId) {
      const mapFault: Record<string, ChaosFault> = {
        FD_EXHAUSTION: 'FD_EXHAUSTION',
        DISK_FULL: 'DISK_FULL',
        CACHE_DOWN: 'MEM_LEAK',
        DB_POOL: 'CPU_RUNAWAY',
        SYN_FLOOD: 'SYN_FLOOD',
        CRASHLOOP: 'CRASHLOOP',
        IMAGE_PULL: 'IMAGE_PULL',
        ARGOCD_DRIFT: 'ARGOCD_DRIFT',
      };
      return injectOsFault(base, mapFault[incident.scenario.rootCause] || 'FD_EXHAUSTION');
    }
    return base;
  });

  const osStateRef = useRef(osState);
  osStateRef.current = osState;

  const prompt = `\r\n\x1b[32mroot@${nodeId}\x1b[0m:~# `;

  const sendCommand = (cmd: string) => {
    if (!termInstanceRef.current) return;
    termInstanceRef.current.writeln(cmd);
    const { output, nextState, justResolved } = executeOsCommand(osStateRef.current, cmd);
    output.forEach((line) => termInstanceRef.current?.writeln(line));
    setOsState(nextState);
    if (justResolved) onResolveIncident();
    termInstanceRef.current.write(prompt);
  };

  useEffect(() => {
    if (!termContainerRef.current) return;

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 12,
      fontFamily: 'Cascadia Code, Fira Code, monospace',
      theme: { background: '#0b1120', foreground: '#e2e8f0' },
      rows: 18,
    });

    term.open(termContainerRef.current);
    termInstanceRef.current = term;

    term.writeln(`\x1b[36mSSH session established -> ${nodeLabel} (${osStateRef.current.kernelVersion})\x1b[0m`);
    term.writeln(`Type \x1b[33mhelp\x1b[0m for threads, /proc, sockets, sysctl, or run quick drills below.`);
    term.write(prompt);

    let buffer = '';

    term.onData((data) => {
      if (data === '\r') {
        term.writeln('');
        const { output, nextState, justResolved } = executeOsCommand(osStateRef.current, buffer);
        output.forEach((line) => term.writeln(line));
        setOsState(nextState);
        if (justResolved) onResolveIncident();
        buffer = '';
        term.write(prompt);
      } else if (data === '\u007F') {
        if (buffer.length > 0) {
          buffer = buffer.slice(0, -1);
          term.write('\b \b');
        }
      } else {
        buffer += data;
        term.write(data);
      }
    });

    return () => term.dispose();
  }, [nodeId, nodeLabel, onResolveIncident]);

  const triggerChaos = (fault: ChaosFault) => {
    setOsState((prev) => injectOsFault(prev, fault));
  };

  const m = getOsMetrics(osState);
  const runningPods = osState.pods.filter((p) => p.status === 'Running').length;

  const pillStyle = (danger: boolean) => ({
    padding: '5px 7px',
    background: danger ? '#dc2626' : 'var(--bg-elevated)',
    color: danger ? '#ffffff' : 'var(--text-primary)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 6,
    fontWeight: 600,
    fontSize: 11,
  });

  return (
    <div className="drawer" style={{ width: 560 }}>
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>SSH / Kernel Shell: {nodeLabel}</strong>
        <button className="btn" onClick={onClose}>Close</button>
      </div>

      <div style={{ padding: '10px 14px', fontSize: 11, fontFamily: 'monospace', borderBottom: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 6 }}>
          <div style={pillStyle(m.cpuPct > 80)}>CPU: {m.cpuPct}%</div>
          <div style={pillStyle(m.memPct > 80)}>Mem: {m.memPct}%</div>
          <div style={pillStyle(m.diskPct > 85)}>Disk: {m.diskPct}%</div>
          <div style={pillStyle(osState.argoHealth === 'Degraded')}>Pods: {runningPods}/{osState.pods.length}</div>
        </div>

        {/* Quick SRE Drills Toolbar */}
        <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
          <span style={{ color: 'var(--text-muted)' }}>Drills:</span>
          <button className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => sendCommand('top -H')}>top -H</button>
          <button className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => sendCommand('ps -efL')}>ps -efL</button>
          <button className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => sendCommand('vmstat 1')}>vmstat</button>
          <button className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => sendCommand('iostat -xz 1')}>iostat</button>
          <button className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => sendCommand('ss -tulpn')}>ss -tulpn</button>
          <button className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => sendCommand('cat /proc/meminfo')}>meminfo</button>
          <button className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => sendCommand('cat /proc/4821/status')}>/proc/status</button>
          <button className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => sendCommand('cat /proc/4821/fd')}>/proc/fd</button>
          <button className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => sendCommand('strace -p 4821')}>strace</button>
          <button className="btn btn-ghost" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => sendCommand('sysctl -a')}>sysctl</button>
        </div>

        {/* Chaos Injection */}
        <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
          <span style={{ color: '#ef4444', fontWeight: 700 }}>Break:</span>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('CPU_RUNAWAY')}>CPU 100%</button>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('MEM_LEAK')}>Leak RAM</button>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('DISK_FULL')}>Disk Full</button>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('FD_EXHAUSTION')}>Exhaust FDs</button>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('SYN_FLOOD')}>SYN Flood</button>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('CRASHLOOP')}>CrashLoop</button>
        </div>
      </div>

      <div style={{ padding: 10, flex: 1 }}>
        <div ref={termContainerRef} />
      </div>
    </div>
  );
}