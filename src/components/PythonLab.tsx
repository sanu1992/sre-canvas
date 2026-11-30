import { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import { Bot, CheckCircle2, Play, Terminal as TermIcon, XCircle } from 'lucide-react';
import { askOllama } from '../engine/ollamaClient';

interface Challenge {
  id: string;
  category: 'DSA' | 'LLD' | 'SRE Automation';
  title: string;
  prompt: string;
  starterCode: string;
  testCode: string;
}

const CHALLENGES: Challenge[] = [
  {
    id: 'dsa-merge',
    category: 'DSA',
    title: 'Merge Overlapping Intervals (Google / Amazon)',
    prompt:
      'Given a list of intervals [start, end], merge all overlapping intervals and return a sorted list of non-overlapping intervals.',
    starterCode: `def merge_intervals(intervals):
    if not intervals:
        return []
    intervals.sort(key=lambda x: x[0])
    merged = [intervals[0]]
    for start, end in intervals[1:]:
        if start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged

print(merge_intervals([[1, 3], [2, 6], [8, 10], [15, 18]]))
`,
    testCode: `
assert merge_intervals([[1,3],[2,6],[8,10],[15,18]]) == [[1,6],[8,10],[15,18]], "Failed basic overlap"
assert merge_intervals([[1,4],[4,5]]) == [[1,5]], "Failed touching intervals"
assert merge_intervals([[6,8],[1,9],[2,4],[4,7]]) == [[1,9]], "Failed unsorted nested intervals"
assert merge_intervals([]) == [], "Failed empty input"
print("ALL 4 DSA TEST CASES PASSED!")
`,
  },
  {
    id: 'lld-ratelimiter',
    category: 'LLD',
    title: 'Token Bucket Rate Limiter (Backend / SRE LLD)',
    prompt:
      'Implement a TokenBucket class with capacity and refill_rate (tokens/sec). allow_request(now_sec) refills tokens based on elapsed time and returns True if >= 1 token is available (consuming 1), else False.',
    starterCode: `class TokenBucket:
    def __init__(self, capacity: int, refill_rate: float):
        self.capacity = capacity
        self.refill_rate = refill_rate
        self.tokens = float(capacity)
        self.last_refill = 0.0

    def allow_request(self, now_sec: float) -> bool:
        elapsed = max(0.0, now_sec - self.last_refill)
        self.tokens = min(self.capacity, self.tokens + elapsed * self.refill_rate)
        self.last_refill = now_sec
        if self.tokens >= 1.0:
            self.tokens -= 1.0
            return True
        return False

tb = TokenBucket(capacity=2, refill_rate=1.0)
print([tb.allow_request(0), tb.allow_request(0), tb.allow_request(0), tb.allow_request(1.0)])
`,
    testCode: `
tb = TokenBucket(capacity=2, refill_rate=1.0)
assert tb.allow_request(0.0) is True, "1st request should pass"
assert tb.allow_request(0.0) is True, "2nd request should pass"
assert tb.allow_request(0.0) is False, "3rd request at t=0 should be throttled"
assert tb.allow_request(1.0) is True, "Request at t=1.0 should pass after refill"
assert tb.allow_request(1.0) is False, "Second request at t=1.0 should be throttled"
print("ALL 5 LLD TEST CASES PASSED!")
`,
  },
  {
    id: 'sre-logparser',
    category: 'SRE Automation',
    title: 'Detect Failing Hosts from Nginx Logs',
    prompt:
      'Write find_unhealthy_hosts(logs, threshold=0.25) that parses lines formatted as "<host> <status_code>" and returns a sorted list of hosts whose 5xx error rate is strictly greater than threshold.',
    starterCode: `from collections import defaultdict

SAMPLE_LOGS = [
    "app-01 200", "app-01 200", "app-01 503",
    "app-02 500", "app-02 503", "app-02 200",
    "app-03 200", "app-03 404", "app-03 200",
]

def find_unhealthy_hosts(logs, threshold=0.25):
    totals = defaultdict(int)
    errors = defaultdict(int)
    for line in logs:
        host, code = line.split()
        totals[host] += 1
        if code.startswith("5"):
            errors[host] += 1
    return sorted([h for h in totals if (errors[h] / totals[h]) > threshold])

print("Unhealthy:", find_unhealthy_hosts(SAMPLE_LOGS))
`,
    testCode: `
logs1 = ["app-01 200", "app-01 200", "app-01 503", "app-02 500", "app-02 503", "app-02 200", "app-03 200"]
assert find_unhealthy_hosts(logs1, 0.25) == ["app-01", "app-02"], "Failed 0.25 threshold"
assert find_unhealthy_hosts(logs1, 0.50) == ["app-02"], "Failed 0.50 threshold"
assert find_unhealthy_hosts(["app-01 404", "app-01 403"], 0.1) == [], "4xx should not count as 5xx"
print("ALL 3 SRE AUTOMATION TEST CASES PASSED!")
`,
  },
];

declare global {
  interface Window {
    loadPyodide?: (config?: { indexURL?: string }) => Promise<{
      runPythonAsync: (code: string) => Promise<unknown>;
    }>;
  }
}

export function PythonLab({ ollamaModel }: { ollamaModel: string }) {
  const [selectedId, setSelectedId] = useState<string>(CHALLENGES[0].id);
  const challenge = CHALLENGES.find((c) => c.id === selectedId) || CHALLENGES[0];

  const [codeMap, setCodeMap] = useState<Record<string, string>>(() =>
    Object.fromEntries(CHALLENGES.map((c) => [c.id, c.starterCode]))
  );
  const [output, setOutput] = useState<string>('Initializing Python 3.12 (Pyodide)...');
  const [status, setStatus] = useState<'loading' | 'ready' | 'running' | 'pass' | 'fail'>('loading');
  const [aiReview, setAiReview] = useState<string>('');
  const [reviewing, setReviewing] = useState(false);

  const pyodideRef = useRef<{ runPythonAsync: (code: string) => Promise<unknown> } | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function initPyodide() {
      try {
        if (!window.loadPyodide) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/pyodide/v0.27.4/full/pyodide.js';
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('Failed to load Pyodide from CDN.'));
            document.head.appendChild(script);
          });
        }
        if (!pyodideRef.current && window.loadPyodide) {
          pyodideRef.current = await window.loadPyodide({
            indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.4/full/',
          });
        }
        if (!cancelled) {
          setStatus('ready');
          setOutput('Python 3.12 ready. Click "Run Code" or "Run Test Suite".');
        }
      } catch (err) {
        if (!cancelled) {
          setStatus('fail');
          setOutput(`Error loading Python runtime: ${String(err)}`);
        }
      }
    }

    initPyodide();
    return () => {
      cancelled = true;
    };
  }, []);

  const executePython = async (includeTests: boolean) => {
    if (!pyodideRef.current) return;
    setStatus('running');
    setOutput('Running...');

    const userCode = codeMap[challenge.id] || '';
    const fullScript = includeTests ? `${userCode}\n${challenge.testCode}` : userCode;

    const wrapper = `
import sys, io, traceback
_buf = io.StringIO()
sys.stdout = _buf
sys.stderr = _buf
_ok = True
try:
    exec(${JSON.stringify(fullScript)}, {})
except Exception:
    _ok = False
    traceback.print_exc()
finally:
    sys.stdout = sys.__stdout__
    sys.stderr = sys.__stderr__
(_ok, _buf.getvalue())
`;

    try {
      const res = (await pyodideRef.current.runPythonAsync(wrapper)) as { toJs: () => [boolean, string] };
      const [ok, text] = res.toJs();
      setOutput(text || '(No output)');
      setStatus(ok ? (includeTests ? 'pass' : 'ready') : 'fail');
    } catch (err) {
      setOutput(String(err));
      setStatus('fail');
    }
  };

  const reviewWithOllama = async () => {
    setReviewing(true);
    setAiReview(`Asking local Ollama (${ollamaModel}) to review your code...`);
    const prompt = `You are a Staff Engineer interviewer at Google/Amazon.
Review this ${challenge.category} Python solution for "${challenge.title}".
Provide a concise review with:
1. Time & Space Complexity (Big-O)
2. Edge cases or concurrency/production risks
3. One concrete improvement

Code:
${codeMap[challenge.id]}`;
    const reply = await askOllama(prompt, ollamaModel);
    setAiReview(reply);
    setReviewing(false);
  };

  return (
    <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
      <div className="sidebar" style={{ width: 270 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8' }}>CODING &amp; AUTOMATION LAB</div>
        {CHALLENGES.map((c) => (
          <div
            key={c.id}
            className="palette-item"
            onClick={() => {
              setSelectedId(c.id);
              setStatus('ready');
              setAiReview('');
            }}
            style={{
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: 4,
              borderColor: c.id === challenge.id ? '#3b82f6' : '#374151',
              background: c.id === challenge.id ? '#1e3a5f' : '#1f2937',
            }}
          >
            <span style={{ fontSize: 10, fontWeight: 700, color: '#60a5fa' }}>{c.category}</span>
            <span style={{ fontSize: 12, fontWeight: 600 }}>{c.title}</span>
          </div>
        ))}

        <div className="validation-box" style={{ marginTop: 12 }}>
          <strong>Problem Statement:</strong>
          <p style={{ marginTop: 6, color: '#cbd5e1' }}>{challenge.prompt}</p>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div
          style={{
            padding: '8px 14px',
            background: '#0f172a',
            borderBottom: '1px solid #1f2937',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600 }}>
            [{challenge.category}] {challenge.title}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn"
              disabled={status === 'loading' || status === 'running'}
              onClick={() => executePython(false)}
            >
              <Play size={14} /> Run Code
            </button>
            <button
              className="btn btn-success"
              disabled={status === 'loading' || status === 'running'}
              onClick={() => executePython(true)}
            >
              <CheckCircle2 size={14} /> Run Test Suite
            </button>
            <button className="btn btn-primary" disabled={reviewing} onClick={reviewWithOllama}>
              <Bot size={14} /> {reviewing ? 'Reviewing...' : 'AI Complexity Review'}
            </button>
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 0 }}>
          <Editor
            height="100%"
            defaultLanguage="python"
            theme="vs-dark"
            value={codeMap[challenge.id]}
            onChange={(val) =>
              setCodeMap((prev) => ({ ...prev, [challenge.id]: val ?? '' }))
            }
            options={{ fontSize: 14, minimap: { enabled: false }, automaticLayout: true }}
          />
        </div>

        <div
          style={{
            height: 200,
            background: '#020617',
            borderTop: '1px solid #1f2937',
            padding: 12,
            fontFamily: 'monospace',
            fontSize: 12,
            overflowY: 'auto',
            display: 'grid',
            gridTemplateColumns: aiReview ? '1fr 1fr' : '1fr',
            gap: 12,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, color: '#94a3b8' }}>
              {status === 'pass' ? (
                <CheckCircle2 size={14} color="#22c55e" />
              ) : status === 'fail' ? (
                <XCircle size={14} color="#ef4444" />
              ) : (
                <TermIcon size={14} />
              )}
              <strong>Python Output ({status.toUpperCase()})</strong>
            </div>
            <pre style={{ whiteSpace: 'pre-wrap', color: status === 'fail' ? '#f87171' : '#e2e8f0' }}>
              {output}
            </pre>
          </div>

          {aiReview && (
            <div style={{ borderLeft: '1px solid #1f2937', paddingLeft: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, color: '#60a5fa' }}>
                <Bot size={14} />
                <strong>Ollama Interviewer Review ({ollamaModel})</strong>
              </div>
              <pre style={{ whiteSpace: 'pre-wrap', color: '#cbd5e1', fontFamily: 'inherit' }}>
                {aiReview}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}