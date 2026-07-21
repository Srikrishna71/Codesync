import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import CodeTypewriter from '../components/CodeTypewriter';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [createName, setCreateName] = useState('');
  const [joinName, setJoinName] = useState('');
  const [joinRoomId, setJoinRoomId] = useState('');
  const [formError, setFormError] = useState(null);

  function handleCreate(e) {
    e.preventDefault();
    const trimmed = createName.trim();
    if (!trimmed) {
      setFormError('Enter a display name to create a room.');
      return;
    }
    navigate('/editor', { state: { username: trimmed, mode: 'create' } });
  }

  function handleJoin(e) {
    e.preventDefault();
    const trimmedName = joinName.trim();
    const trimmedRoom = joinRoomId.trim();
    if (!trimmedName || !trimmedRoom) {
      setFormError('Enter both a display name and a room ID to join.');
      return;
    }
    navigate(`/editor/${trimmedRoom}`, { state: { username: trimmedName, mode: 'join' } });
  }

  return (
    <div className="min-h-full bg-[var(--color-bg)]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="font-display text-lg font-semibold tracking-tight">
          Code<span style={{ color: 'var(--color-accent)' }}>Sync</span>
        </div>
        <div className="flex items-center gap-5">
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className="rounded-full border border-[var(--color-border)] px-3 py-1.5 text-xs text-[var(--color-text)] hover:border-[var(--color-accent)]/50"
            >
              Go to Dashboard
            </Link>
          ) : (
            <Link
              to="/login"
              className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            >
              Log in
            </Link>
          )}
          <a
            href="https://github.com"
            className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
          >
            Source
          </a>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-14 px-6 pb-24 pt-8 lg:grid-cols-2 lg:items-center">
        <div>
          <p className="mb-3 font-display text-xs uppercase tracking-[0.2em] text-[var(--color-text-muted)]">
            real-time · room-based · no accounts
          </p>
          <h1 className="text-4xl font-bold leading-tight text-[var(--color-text)] sm:text-5xl">
            Edit code together,
            <br />
            <span style={{ color: 'var(--color-accent)' }}>live.</span>
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[var(--color-text-muted)]">
            Spin up a room, share the ID, and watch every keystroke sync instantly.
            No sign-up. No setup. Close the tab and the room disappears with you.
          </p>
          <div className="mt-8 hidden lg:block">
            <CodeTypewriter />
          </div>
        </div>

        <div className="flex flex-col gap-5">
          {formError && (
            <div className="rounded-lg border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-4 py-2.5 text-sm text-[var(--color-danger)]">
              {formError}
            </div>
          )}

          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
          >
            <h2 className="font-display text-sm font-semibold text-[var(--color-text)]">
              Create a room
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              You'll get a fresh room ID to share with collaborators.
            </p>
            <input
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              placeholder="Your display name"
              maxLength={24}
              className="mt-4 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)]/60"
            />
            <button
              type="submit"
              className="mt-4 w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--color-accent)', color: '#0b0e14' }}
            >
              Create room
            </button>
          </form>

          <form
            onSubmit={handleJoin}
            className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
          >
            <h2 className="font-display text-sm font-semibold text-[var(--color-text)]">
              Join a room
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Enter the room ID someone shared with you.
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <input
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                placeholder="Your display name"
                maxLength={24}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)]/60"
              />
              <input
                value={joinRoomId}
                onChange={(e) => setJoinRoomId(e.target.value)}
                placeholder="Room ID"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 font-display text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)]/60"
              />
            </div>
            <button
              type="submit"
              className="mt-4 w-full rounded-lg border border-[var(--color-border)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-accent)]/50"
            >
              Join room
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}