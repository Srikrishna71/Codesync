import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../utils/api';

function formatRelativeTime(iso) {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diffMs / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export default function DashboardPage() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState(null);
  const [joinRoomId, setJoinRoomId] = useState('');

  useEffect(() => {
    let cancelled = false;
    apiFetch('/api/dashboard', { token })
      .then((data) => {
        if (!cancelled) setDashboard(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  function handleCreateRoom() {
    navigate('/editor', {
      state: {
        username: user.username,
        mode: 'create',
        preferredLanguage: dashboard?.preferences?.language,
        preferredTheme: dashboard?.preferences?.theme,
      },
    });
  }

  function handleJoinRoom(e) {
    e.preventDefault();
    const trimmed = joinRoomId.trim();
    if (!trimmed) return;
    navigate(`/editor/${trimmed}`, { state: { username: user.username, mode: 'join' } });
  }

  function handleContinue(roomId) {
    navigate(`/editor/${roomId}`, { state: { username: user.username, mode: 'join' } });
  }

  function handleGoHome() {
    navigate('/');
  }

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <div className="min-h-full bg-[var(--color-bg)]">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-6 py-6">
        <div className="font-display text-lg font-semibold tracking-tight">
          Code<span style={{ color: 'var(--color-accent)' }}>Sync</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-[var(--color-text-muted)]">
            Signed in as <span className="text-[var(--color-text)]">{user?.username}</span>
          </span>
          <button
            onClick={handleGoHome}
            className="rounded-full border border-[var(--color-border)] px-3 py-1.5 text-xs text-[var(--color-text)] hover:border-[var(--color-accent)]/50"
          >
            Home
          </button>
          <button
            onClick={handleLogout}
            className="rounded-full border border-[var(--color-border)] px-3 py-1.5 text-xs text-[var(--color-text)] hover:border-[var(--color-danger)]/50 hover:text-[var(--color-danger)]"
          >
            Log out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 pb-24">
        {error && (
          <div className="mb-6 rounded-lg border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-4 py-2.5 text-sm text-[var(--color-danger)]">
            {error}
          </div>
        )}

        {dashboard && dashboard.persistenceEnabled === false && (
          <div className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-400">
            Room history isn't being saved right now (no database is configured on the server), so
            this list will be empty until that's set up. Everything else still works normally.
          </div>
        )}

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <button
            onClick={handleCreateRoom}
            className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-left transition-colors hover:border-[var(--color-accent)]/50"
          >
            <h2 className="font-display text-sm font-semibold text-[var(--color-text)]">
              + Create a new room
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Starts fresh with your saved language and theme.
            </p>
          </button>

          <form
            onSubmit={handleJoinRoom}
            className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
          >
            <h2 className="font-display text-sm font-semibold text-[var(--color-text)]">Join a room</h2>
            <div className="mt-2 flex gap-2">
              <input
                value={joinRoomId}
                onChange={(e) => setJoinRoomId(e.target.value)}
                placeholder="Room ID"
                className="min-w-0 flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 font-display text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-accent)]/60"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm text-[var(--color-text)] hover:border-[var(--color-accent)]/50"
              >
                Join
              </button>
            </div>
          </form>
        </div>

        {dashboard?.lastRoomId && (
          <button
            onClick={() => handleContinue(dashboard.lastRoomId)}
            className="mb-6 flex w-full items-center justify-between rounded-2xl border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 px-5 py-4 text-left hover:border-[var(--color-accent)]"
          >
            <span className="font-display text-sm font-semibold text-[var(--color-text)]">
              Continue your last session
            </span>
            <span className="font-display text-xs text-[var(--color-accent)]">
              room {dashboard.lastRoomId} →
            </span>
          </button>
        )}

        <h2 className="mb-3 font-display text-sm font-semibold text-[var(--color-text-muted)]">
          Recent rooms
        </h2>
        {!dashboard ? (
          <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
        ) : dashboard.recentRooms.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">
            No rooms yet — create one above to get started.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {dashboard.recentRooms.map((room) => (
              <li key={room.roomId}>
                <button
                  onClick={() => handleContinue(room.roomId)}
                  className="flex w-full items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-left hover:border-[var(--color-accent)]/40"
                >
                  <div>
                    <div className="font-display text-sm text-[var(--color-text)]">{room.roomId}</div>
                    <div className="text-xs text-[var(--color-text-muted)]">
                      {room.language ?? 'unknown language'} ·{' '}
                      {room.stillActive ? 'active' : 'may have been cleaned up'}
                    </div>
                  </div>
                  <span className="text-xs text-[var(--color-text-muted)]">
                    {formatRelativeTime(room.lastOpened)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}