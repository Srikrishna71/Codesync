const TONE_COLOR = {
  join: 'var(--color-accent)',
  leave: 'var(--color-text-muted)',
  error: 'var(--color-danger)',
  info: 'var(--color-accent)',
};

const TONE_SYMBOL = {
  join: '+',
  leave: '−',
  error: '!',
  info: 'i',
};

export default function ToastStack({ notifications }) {
  if (notifications.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-40 flex w-72 flex-col gap-2">
      {notifications.map((n) => (
        <div
          key={n.id}
          className="animate-slide-in flex items-start gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 font-display text-xs shadow-lg"
          style={{ borderLeftColor: TONE_COLOR[n.tone], borderLeftWidth: 2 }}
        >
          <span className="mt-px font-semibold" style={{ color: TONE_COLOR[n.tone] }}>
            {TONE_SYMBOL[n.tone]}
          </span>
          <span className="text-[var(--color-text)]">{n.text}</span>
        </div>
      ))}
    </div>
  );
}