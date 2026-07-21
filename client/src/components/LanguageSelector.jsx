import { SUPPORTED_LANGUAGES } from '../utils/constants';

export default function LanguageSelector({ language, onChange }) {
  return (
    <select
      value={language}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-display text-xs text-[var(--color-text)] outline-none hover:border-[var(--color-accent)]/50 focus:border-[var(--color-accent)]/60"
      title="Programming language"
    >
      {SUPPORTED_LANGUAGES.map((lang) => (
        <option key={lang.value} value={lang.value}>
          {lang.label}
        </option>
      ))}
    </select>
  );
}
