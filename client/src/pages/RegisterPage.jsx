import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const { register, authError } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    const ok = await register(username.trim(), email.trim(), password);
    setSubmitting(false);
    if (ok) navigate('/dashboard', { replace: true });
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-[var(--color-bg)] px-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
      >
        <div className="mb-1 font-display text-lg font-semibold tracking-tight">
          Code<span style={{ color: 'var(--color-accent)' }}>Sync</span>
        </div>
        <h1 className="mb-5 text-sm text-[var(--color-text-muted)]">Create an account</h1>

        {authError && (
          <div className="mb-4 rounded-lg border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-3.5 py-2 text-sm text-[var(--color-danger)]">
            {authError}
          </div>
        )}

        <label className="mb-1 block text-xs text-[var(--color-text-muted)]">Display name</label>
        <input
          required
          maxLength={24}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="mb-4 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]/60"
        />

        <label className="mb-1 block text-xs text-[var(--color-text-muted)]">Email</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mb-4 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]/60"
        />

        <label className="mb-1 block text-xs text-[var(--color-text-muted)]">Password</label>
        <input
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]/60"
        />
        <p className="mb-5 text-xs text-[var(--color-text-muted)]">At least 8 characters.</p>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
          style={{ backgroundColor: 'var(--color-accent)', color: '#0b0e14' }}
        >
          {submitting ? 'Creating account…' : 'Create account'}
        </button>

        <p className="mt-4 text-center text-xs text-[var(--color-text-muted)]">
          Already have an account?{' '}
          <Link to="/login" className="text-[var(--color-accent)] hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
}
