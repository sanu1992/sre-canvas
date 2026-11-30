import { useState } from 'react';
import { Pause, Play, Search, Trash2, X } from 'lucide-react';
import type { CentralizedLogEntry } from '../engine/simEngine';

interface Props {
  logs: CentralizedLogEntry[];
  onClear: () => void;
  onClose: () => void;
}

export function GlobalLogStreamDrawer({ logs, onClear, onClose }: Props) {
  const [filterLevel, setFilterLevel] = useState<'ALL' | 'INFO' | 'WARN' | 'ERROR'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [isPaused, setIsPaused] = useState(false);

  const displayedLogs = logs
    .filter((l) => (filterLevel === 'ALL' ? true : l.level === filterLevel))
    .filter(
      (l) =>
        l.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
        l.serviceLabel.toLowerCase().includes(searchTerm.toLowerCase()) ||
        l.serviceId.toLowerCase().includes(searchTerm.toLowerCase())
    );

  const getLevelColor = (level: string) => {
    if (level === 'ERROR') return '#ef4444';
    if (level === 'WARN') return '#f59e0b';
    return '#10b981';
  };

  return (
    <div className="global-log-drawer">
      <div className="global-log-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontWeight: 800, fontSize: 13, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
            Global Service Telemetry Stream (Centralized Ingestion)
          </span>
          <span
            className="obs-pill-live"
            style={{
              background: isPaused ? 'rgba(245, 158, 11, 0.15)' : undefined,
              color: isPaused ? '#f59e0b' : undefined,
              borderColor: isPaused ? '#f59e0b' : undefined,
            }}
          >
            {isPaused ? 'STREAM PAUSED' : `LIVE BUFFER (${logs.length} entries)`}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              display: 'flex',
              background: 'var(--bg-input)',
              padding: 2,
              borderRadius: 6,
              border: '1px solid var(--border-subtle)',
              gap: 3,
            }}
          >
            {(['ALL', 'ERROR', 'WARN', 'INFO'] as const).map((lvl) => (
              <button
                key={lvl}
                className="btn btn-ghost"
                style={{
                  padding: '2px 7px',
                  fontSize: 10,
                  fontWeight: 700,
                  background: filterLevel === lvl ? 'var(--bg-elevated)' : 'transparent',
                  color: filterLevel === lvl ? getLevelColor(lvl) : 'var(--text-muted)',
                }}
                onClick={() => setFilterLevel(lvl)}
              >
                {lvl}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative' }}>
            <Search size={12} style={{ position: 'absolute', left: 7, top: 7, color: 'var(--text-muted)' }} />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter service, PID, or text..."
              className="topbar-input"
              style={{ width: 180, paddingLeft: 24, fontSize: 11, height: 26 }}
            />
          </div>

          <button
            className="btn btn-ghost"
            style={{ padding: '4px 8px', fontSize: 11 }}
            onClick={() => setIsPaused((p) => !p)}
            title={isPaused ? 'Resume live ingestion' : 'Pause stream'}
          >
            {isPaused ? <Play size={12} color="#10b981" /> : <Pause size={12} color="#f59e0b" />}
            {isPaused ? 'Resume' : 'Pause'}
          </button>

          <button
            className="btn btn-ghost"
            style={{ padding: '4px 8px', fontSize: 11 }}
            onClick={onClear}
            title="Purge buffer"
          >
            <Trash2 size={12} /> Clear
          </button>

          <button className="btn btn-ghost" onClick={onClose} style={{ padding: '4px 8px' }}>
            <X size={13} />
          </button>
        </div>
      </div>

      <div className="global-log-body">
        {displayedLogs.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: 12, padding: 16, textAlign: 'center' }}>
            No logs matching filter criteria.
          </div>
        ) : (
          displayedLogs.slice(-120).map((log) => (
            <div key={log.id} className="global-log-line">
              <span className="log-col-time">{log.timestamp}</span>
              <span
                className="log-col-level"
                style={{
                  color: getLevelColor(log.level),
                  borderColor: getLevelColor(log.level),
                }}
              >
                {log.level}
              </span>
              <span className="log-col-service">[{log.serviceLabel}]</span>
              <span className="log-col-msg" style={{ color: log.level === 'ERROR' ? '#fca5a5' : undefined }}>
                {log.message}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}