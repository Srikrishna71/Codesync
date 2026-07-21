export default function ThemeToggle({ theme, onChange }) {
  const isDark = theme === 'dark';

  return (
    <button
      onClick={() => onChange(isDark ? 'light' : 'dark')}
      className="flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-display text-xs text-[var(--color-text)] hover:border-[var(--color-accent)]/50"
      title="Toggle editor theme"
    >
      <span>{isDark ? '🌙' : '☀️'}</span>
      <span className="hidden sm:inline">{isDark ? 'Dark' : 'Light'}</span>
    </button>
  );
}
