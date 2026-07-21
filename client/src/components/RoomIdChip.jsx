import { useState } from 'react';

export default function RoomIdChip({ roomId, onCopied }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopied(true);
      onCopied?.();
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API can fail in insecure contexts; fail silently, the ID is still visible.
    }
  }

  return (
    <button
      onClick={handleCopy}
      className="group flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-display text-xs text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)]/50"
      title="Copy room ID"
    >
      <span className="text-[var(--color-text-muted)]">room</span>
      <span>{roomId}</span>
      <span className="text-[var(--color-text-muted)] group-hover:text-[var(--color-accent)]">
        {copied ? '✓' : '⧉'}
      </span>
    </button>
  );
}
