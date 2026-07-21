import { useEffect, useState } from 'react';

const LINES = [
  "function mergeState(local, incoming) {",
  "  // last write wins for phase 1",
  "  return incoming.timestamp > local.timestamp",
  "    ? incoming",
  "    : local;",
  "}",
];

const FULL_TEXT = LINES.join('\n');

export default function CodeTypewriter() {
  const [visibleChars, setVisibleChars] = useState(0);

  useEffect(() => {
    if (visibleChars >= FULL_TEXT.length) return;
    const delay = FULL_TEXT[visibleChars] === '\n' ? 120 : 22;
    const timer = setTimeout(() => setVisibleChars((c) => c + 1), delay);
    return () => clearTimeout(timer);
  }, [visibleChars]);

  const shown = FULL_TEXT.slice(0, visibleChars);
  const isSecondUserActive = visibleChars > FULL_TEXT.length * 0.4;

  return (
    <pre className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 font-display text-[13px] leading-relaxed text-[var(--color-text)] shadow-2xl shadow-black/40">
      <code>
        {shown}
        <span className="animate-pulse" style={{ color: 'var(--color-accent)' }}>
          ▍
        </span>
        {isSecondUserActive && (
          <span className="ml-1 animate-pulse" style={{ color: '#a78bfa' }}>
            ▍
          </span>
        )}
      </code>
    </pre>
  );
}
