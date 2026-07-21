import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

const STATUS_LABEL = {
  idle: 'Ready',
  running: 'Running…',
  completed: 'Completed',
  failed: 'Failed',
};

const STATUS_COLOR = {
  idle: 'var(--color-text-muted)',
  running: 'var(--color-accent)',
  completed: '#a3e635',
  failed: 'var(--color-danger)',
};

function outputForTab(tab, result) {
  if (!result) return '';
  if (tab === 'stdout') return result.stdout ?? '';
  if (tab === 'stderr') return result.stderr ?? '';
  return result.compileOutput ?? '';
}

// Judge0 reports memory in KB; format as MB to one decimal, matching the
// "12.3 MB" style requested. 0/null (e.g. a compile failure never ran)
// displays as a plain "0 MB" rather than "0.0 MB".
function formatMemory(memoryKb) {
  if (!memoryKb) return '0 MB';
  return `${(memoryKb / 1024).toFixed(1)} MB`;
}

function formatTimestamp(ms) {
  if (!ms) return '';
  const date = new Date(ms);
  const datePart = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timePart = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  return `${datePart}, ${timePart}`;
}

function ExecutionMeta({ executionState, executionResult, language }) {
  if (executionState !== 'completed' && executionState !== 'failed') return null;

  const succeeded = executionState === 'completed';
  const title = succeeded ? 'Execution Successful' : 'Execution Failed';
  const icon = succeeded ? '✓' : '✗';
  const color = succeeded ? '#a3e635' : 'var(--color-danger)';

  return (
    <div className="border-b border-[var(--color-border)] px-3 py-2 font-display text-xs">
      <div className="mb-1.5 flex items-center gap-1.5 font-semibold" style={{ color }}>
        <span>{icon}</span>
        <span>{title}</span>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[var(--color-text-muted)] sm:grid-cols-4">
        <div>
          Language: <span className="text-[var(--color-text)]">{language}</span>
        </div>
        <div>
          Execution Time:{' '}
          <span className="text-[var(--color-text)]">
            {executionResult?.time != null ? `${executionResult.time} s` : '—'}
          </span>
        </div>
        <div>
          Memory: <span className="text-[var(--color-text)]">{formatMemory(executionResult?.memory)}</span>
        </div>
        <div>
          Executed At:{' '}
          <span className="text-[var(--color-text)]">{formatTimestamp(executionResult?.executedAt)}</span>
        </div>
      </div>
    </div>
  );
}

export default forwardRef(function ExecutionPanel(
  {
    executionState,
    executionResult,
    executionStartedBy,
    language,
    stdin,
    onStdinChange,
    canRun,
    unsupportedReason,
    onRun,
  },
  forwardedRef
) {
  const [activeTab, setActiveTab] = useState('stdout');
  const [copied, setCopied] = useState(false);
  const [cleared, setCleared] = useState(false);
  const outputRef = useRef(null);

  const isRunning = executionState === 'running';

  useImperativeHandle(forwardedRef, () => ({
    clearConsole: () => setCleared(true),
  }));

  // A fresh run always supersedes a manually-cleared console.
  useEffect(() => {
    if (isRunning) setCleared(false);
  }, [isRunning]);

  // Auto-scroll to the latest output whenever a new result lands.
  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [executionResult, activeTab]);

  // Jump to whichever tab actually has content once a run completes, so a
  // compile error (which lands in "compile", not "stdout") isn't missed.
  useEffect(() => {
    if (!executionResult) return;
    if (executionResult.compileOutput) setActiveTab('compile');
    else if (executionResult.stderr) setActiveTab('stderr');
    else setActiveTab('stdout');
  }, [executionResult]);

  function handleCopy() {
    const text = outputForTab(activeTab, executionResult);
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  const activeOutput = cleared ? '' : outputForTab(activeTab, executionResult);
  const failureMessage = !cleared && executionState === 'failed' ? executionResult?.message : null;

  return (
    <div className="flex h-72 min-h-[10rem] resize-y flex-col overflow-hidden border-t border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] px-3 py-2">
        <button
          onClick={onRun}
          disabled={!canRun || isRunning}
          title={!canRun ? unsupportedReason : 'Run (Ctrl/Cmd+Enter)'}
          className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: 'var(--color-accent)', color: '#0b0e14' }}
        >
          {isRunning ? (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#0b0e14]/30 border-t-[#0b0e14]" />
          ) : (
            '▶'
          )}
          Run
        </button>

        <span className="flex items-center gap-1.5 font-display text-xs" style={{ color: STATUS_COLOR[executionState] }}>
          <span
            className={`h-1.5 w-1.5 rounded-full ${isRunning ? 'pulse-dot' : ''}`}
            style={{ backgroundColor: STATUS_COLOR[executionState] }}
          />
          {STATUS_LABEL[executionState]}
          {isRunning && executionStartedBy && ` — started by ${executionStartedBy}`}
        </span>
      </div>

      <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-3 py-1.5">
        <label className="pt-1 text-xs text-[var(--color-text-muted)]">stdin</label>
        <textarea
          value={stdin}
          onChange={(e) => onStdinChange(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder="Optional input for your program (supports multiple lines)"
          rows={1}
          className="flex-1 resize-y rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 font-display text-xs text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)]/60"
        />
      </div>

      {!cleared && <ExecutionMeta executionState={executionState} executionResult={executionResult} language={language} />}

      <div className="flex flex-wrap items-center justify-between gap-x-2 border-b border-[var(--color-border)] px-3">
        <div className="flex gap-2 sm:gap-3">
          {['stdout', 'stderr', 'compile'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`border-b-2 py-1.5 text-xs font-semibold ${
                activeTab === tab ? 'text-[var(--color-text)]' : 'border-transparent text-[var(--color-text-muted)]'
              }`}
              style={activeTab === tab ? { borderColor: 'var(--color-accent)' } : { borderColor: 'transparent' }}
            >
              {tab === 'compile' ? 'Compile output' : tab}
            </button>
          ))}
        </div>
        <button
          onClick={handleCopy}
          disabled={!activeOutput}
          className="py-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] disabled:opacity-40"
        >
          {copied ? 'Copied ✓' : 'Copy'}
        </button>
      </div>

      <pre
        ref={outputRef}
        className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words px-3 py-2 font-display text-xs text-[var(--color-text)]"
      >
        {failureMessage ? (
          <span style={{ color: 'var(--color-danger)' }}>{failureMessage}</span>
        ) : activeOutput ? (
          activeOutput
        ) : (
          <span className="text-[var(--color-text-muted)]">
            {isRunning ? 'Waiting for output…' : 'Run your code to see output here.'}
          </span>
        )}
      </pre>
    </div>
  );
});
