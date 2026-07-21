const STATE_CONFIG = {
  connected: { label: 'Connected', color: 'var(--color-accent)', pulse: true },
  connecting: { label: 'Connecting…', color: '#fbbf24', pulse: true },
  reconnecting: { label: 'Reconnecting…', color: '#fbbf24', pulse: true },
  disconnected: { label: 'Disconnected', color: 'var(--color-danger)', pulse: false },
};

export default function ConnectionStatus({ connectionState, onReconnect }) {
  const config = STATE_CONFIG[connectionState] ?? STATE_CONFIG.connecting;

  return (
    <div className="flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs">
      <span
        className={`h-2 w-2 rounded-full ${config.pulse ? 'pulse-dot' : ''}`}
        style={{ backgroundColor: config.color }}
      />
      <span className="text-[var(--color-text-muted)]">{config.label}</span>
      {connectionState === 'disconnected' && onReconnect && (
        <button
          onClick={onReconnect}
          className="ml-1 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[var(--color-accent)] hover:border-[var(--color-accent)]/60"
        >
          Retry
        </button>
      )}
    </div>
  );
}
