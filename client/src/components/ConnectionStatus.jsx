const STATE_CONFIG = {
  connected: { label: 'Connected', color: 'var(--color-accent)', pulse: true },
  connecting: { label: 'Connecting…', color: 'var(--color-warning)', pulse: true },
  reconnecting: { label: 'Reconnecting…', color: 'var(--color-warning)', pulse: true },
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
      {connectionState === 'disconnected' && (
        <button
          onClick={onReconnect}
          className="ml-1 text-[var(--color-accent)] hover:underline"
        >
          Retry
        </button>
      )}
    </div>
  );
}