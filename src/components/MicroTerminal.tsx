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
  const serviceName = incident.scenario.serviceName;

  const [osState, setOsState] = useState<VirtualOsState>(() => {
    const base = createInitialOsState(nodeId, serviceName);
    if (incident.active && !incident.resolved && nodeId === incident.faultyNodeId) {
      const mapFault: Record<string, ChaosFault> = {
        FD_EXHAUSTION: 'FD_EXHAUSTION',
        DISK_FULL: 'DISK_FULL',
        CACHE_DOWN: 'MEM_LEAK',
        DB_POOL: 'CPU_RUNAWAY',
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

  useEffect(() => {
    if (!termContainerRef.current) return;

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 12,
      theme: { background: '#0b1120', foreground: '#e2e8f0' },
      rows: 18,
    });

    term.open(termContainerRef.current);
    const prompt = `\r\n\x1b[32mroot@${nodeId}\x1b[0m:~# `;

    term.writeln(`\x1b[36mConnected to ${nodeLabel} (Linux 6.6.14 + kubectl + argocd)\x1b[0m`);
    term.writeln(`Type \x1b[33mhelp\x1b[0m for Linux OS & Kubernetes/ArgoCD commands.`);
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
    padding: '6px 8px',
    background: danger ? '#dc2626' : 'var(--bg-elevated)',
    color: danger ? '#ffffff' : 'var(--text-primary)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 6,
    fontWeight: 600,
  });

  return (
    <div className="drawer">
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>Micro OS / K8s: {nodeLabel}</strong>
        <button className="btn" onClick={onClose}>Close</button>
      </div>

      <div style={{ padding: '10px 14px', fontSize: 12, fontFamily: 'monospace', borderBottom: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 6 }}>
          <div style={pillStyle(m.cpuPct > 80)}>CPU: {m.cpuPct}%</div>
          <div style={pillStyle(m.memPct > 80)}>Mem: {m.memPct}%</div>
          <div style={pillStyle(m.diskPct > 85)}>Disk: {m.diskPct}%</div>
          <div style={pillStyle(osState.argoHealth === 'Degraded')}>Pods: {runningPods}/{osState.pods.length}</div>
        </div>

        <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
          <span style={{ color: 'var(--text-muted)' }}>OS:</span>
          <button className="btn btn-danger" style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => triggerChaos('CPU_RUNAWAY')}>CPU</button>
          <button className="btn btn-danger" style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => triggerChaos('MEM_LEAK')}>Mem</button>
          <button className="btn btn-danger" style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => triggerChaos('DISK_FULL')}>Disk</button>
          <button className="btn btn-danger" style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => triggerChaos('FD_EXHAUSTION')}>FDs</button>
        </div>

        <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
          <span style={{ color: '#3b82f6', fontWeight: 700 }}>K8s:</span>
          <button className="btn btn-danger" style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => triggerChaos('CRASHLOOP')}>CrashLoop</button>
          <button className="btn btn-danger" style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => triggerChaos('IMAGE_PULL')}>ImagePull</button>
          <button className="btn btn-danger" style={{ padding: '3px 7px', fontSize: 11 }} onClick={() => triggerChaos('ARGOCD_DRIFT')}>Argo Drift</button>
        </div>
      </div>

      <div style={{ padding: 10, flex: 1 }}>
        <div ref={termContainerRef} />
      </div>
    </div>
  );
}