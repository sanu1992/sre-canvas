import { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { BookOpen, Terminal as TermIcon, Wrench } from 'lucide-react';
import type { IncidentState } from '../engine/validator';
import { getPlaybookForKind } from '../engine/componentPlaybooks';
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
  nodeKind: string;
  incident: IncidentState;
  onResolveIncident: () => void;
  onClose: () => void;
}

export function MicroTerminal({
  nodeId,
  nodeLabel,
  nodeKind,
  incident,
  onResolveIncident,
  onClose,
}: Props) {
  const [subTab, setSubTab] = useState<'guide' | 'cli'>('guide');
  const termContainerRef = useRef<HTMLDivElement | null>(null);
  const termInstanceRef = useRef<Terminal | null>(null);

  const playbook = getPlaybookForKind(nodeKind);
  const serviceName = incident.scenario.serviceName;

  const [osState, setOsState] = useState<VirtualOsState>(() => {
    const base = createInitialOsState(nodeId, serviceName, nodeKind);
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
        LOG_BACKPRESSURE: 'DISK_FULL',
        GEO_HOTSPOT: 'CPU_RUNAWAY',
      };
      return injectOsFault(base, mapFault[incident.scenario.rootCause] || 'FD_EXHAUSTION');
    }
    return base;
  });

  const osStateRef = useRef(osState);
  osStateRef.current = osState;

  const prompt = `\r\n\x1b[32mroot@${nodeId}\x1b[0m:~# `;

  const runAndSwitchToCli = (cmd: string) => {
    setSubTab('cli');
    setTimeout(() => {
      if (!termInstanceRef.current) return;
      termInstanceRef.current.writeln(cmd);
      const { output, nextState, justResolved } = executeOsCommand(osStateRef.current, cmd);
      output.forEach((line) => termInstanceRef.current?.writeln(line));
      setOsState(nextState);
      if (justResolved) onResolveIncident();
      termInstanceRef.current.write(prompt);
    }, 30);
  };

  useEffect(() => {
    if (subTab !== 'cli' || !termContainerRef.current) return;

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 12,
      fontFamily: 'Cascadia Code, Fira Code, monospace',
      theme: { background: '#0b1120', foreground: '#e2e8f0' },
      rows: 17,
    });

    term.open(termContainerRef.current);
    termInstanceRef.current = term;

    term.writeln(`\x1b[36m${playbook.roleTitle} — ${nodeLabel}\x1b[0m`);
    term.writeln(`Type \x1b[33mhelp\x1b[0m for domain + OS commands.`);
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

    return () => {
      term.dispose();
      termInstanceRef.current = null;
    };
  }, [subTab, nodeId, nodeLabel, playbook.roleTitle, onResolveIncident]);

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
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div>
          <strong style={{ fontSize: 13 }}>{nodeLabel}</strong>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{playbook.roleTitle}</div>
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <div className="tab-group">
            <button
              className={`btn ${subTab === 'guide' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ padding: '4px 8px', fontSize: 11 }}
              onClick={() => setSubTab('guide')}
            >
              <BookOpen size={12} /> Playbook
            </button>
            <button
              className={`btn ${subTab === 'cli' ? 'btn-primary' : 'btn-ghost'}`}
              style={{ padding: '4px 8px', fontSize: 11 }}
              onClick={() => setSubTab('cli')}
            >
              <TermIcon size={12} /> CLI
            </button>
          </div>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </div>

      {/* Live Telemetry & Chaos Controls */}
      <div style={{ padding: '10px 14px', fontSize: 11, fontFamily: 'monospace', borderBottom: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 6 }}>
          <div style={pillStyle(m.cpuPct > 80)}>CPU: {m.cpuPct}%</div>
          <div style={pillStyle(m.memPct > 80)}>Mem: {m.memPct}%</div>
          <div style={pillStyle(m.diskPct > 85)}>Disk: {m.diskPct}%</div>
          <div style={pillStyle(osState.argoHealth === 'Degraded')}>Pods: {runningPods}/{osState.pods.length}</div>
        </div>

        <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
          <span style={{ color: '#ef4444', fontWeight: 700 }}>Inject Fault:</span>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('CPU_RUNAWAY')}>CPU Spike</button>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('MEM_LEAK')}>Mem Leak</button>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('DISK_FULL')}>Disk Full</button>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('FD_EXHAUSTION')}>FD Limit</button>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('CRASHLOOP')}>CrashLoop</button>
          <button className="btn btn-danger" style={{ padding: '2px 6px', fontSize: 10 }} onClick={() => triggerChaos('ARGOCD_DRIFT')}>Argo Drift</button>
        </div>
      </div>

      {subTab === 'guide' ? (
        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 12, lineHeight: 1.55 }}>
          <div className="validation-box" style={{ marginTop: 0 }}>
            <strong>How This Component Works in {incident.scenario.name}:</strong>
            <p style={{ marginTop: 4, color: 'var(--text-muted)' }}>{playbook.whatItDoes}</p>
          </div>

          <div>
            <strong style={{ fontSize: 12 }}>Key Signals to Watch:</strong>
            <ul style={{ marginTop: 4, paddingLeft: 18, color: 'var(--text-muted)' }}>
              {playbook.keyMetricsToWatch.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <strong style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Wrench size={13} color="var(--accent-blue)" /> Run Domain &amp; OS Checks (Click to Run in CLI):
            </strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 6 }}>
              {[...playbook.domainCommands, ...playbook.linuxCommands].map((c, idx) => (
                <button
                  key={idx}
                  className="palette-item"
                  style={{ textAlign: 'left', justifyContent: 'space-between' }}
                  onClick={() => runAndSwitchToCli(c.cmd)}
                >
                  <div>
                    <code style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{c.cmd}</code>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.desc}</div>
                  </div>
                  <span style={{ fontSize: 10, color: 'var(--accent-blue)' }}>Run →</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <strong style={{ fontSize: 12 }}>Failure Modes &amp; Remediation:</strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
              {playbook.commonFailureModes.map((fm, idx) => (
                <div key={idx} className="validation-box" style={{ marginTop: 0 }}>
                  <div style={{ fontWeight: 700, color: '#ef4444' }}>{fm.symptom}</div>
                  <div style={{ marginTop: 4 }}><strong>Spot:</strong> {fm.howToSpot}</div>
                  <div style={{ marginTop: 2 }}><strong>Fix:</strong> {fm.howToFix}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div style={{ padding: 10, flex: 1 }}>
          <div ref={termContainerRef} />
        </div>
      )}
    </div>
  );
}