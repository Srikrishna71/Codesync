import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import { useRoomSession } from '../hooks/useRoomSession';
import { loadSession } from '../utils/session';
import { EXECUTABLE_LANGUAGES } from '../utils/constants';
import { downloadFile } from '../utils/fileIO';
import ConnectionStatus from '../components/ConnectionStatus';
import RoomIdChip from '../components/RoomIdChip';
import SidePanel from '../components/SidePanel';
import ToastStack from '../components/ToastStack';
import CollaborativeEditor from '../components/CollaborativeEditor';
import LanguageSelector from '../components/LanguageSelector';
import ThemeToggle from '../components/ThemeToggle';
import Toolbar from '../components/Toolbar';
import ExecutionPanel from '../components/ExecutionPanel';

const EDITOR_OPTIONS = {
  fontSize: 14,
  fontFamily: "'JetBrains Mono', monospace",
  minimap: { enabled: false },
  padding: { top: 16 },
  scrollBeyondLastLine: false,
};

export default function EditorPage() {
  const { roomId: roomIdParam } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { socket, isConnected, connectionState, reconnectManually } = useSocket();

  // Resolve identity for this visit: explicit router state (came from the
  // landing page) takes priority, then a persisted session matching this
  // exact room (a refresh), otherwise we don't know who this is yet and
  // prompt for a name.
  const persisted = roomIdParam ? loadSession() : null;
  const persistedMatchesRoom = persisted && persisted.roomId === roomIdParam;

  const [nameDraft, setNameDraft] = useState('');
  const [username, setUsername] = useState(
    location.state?.username ?? (persistedMatchesRoom ? persisted.username : null)
  );
  const mode = location.state?.mode ?? (roomIdParam ? 'join' : 'create');
  const { token, user, updatePreferences } = useAuth();
  const preferredLanguage = location.state?.preferredLanguage ?? user?.preferences?.language;
  const preferredTheme = location.state?.preferredTheme ?? user?.preferences?.theme;

  const {
    status,
    roomId,
    codeSync,
    language,
    theme,
    participants,
    notifications,
    errorMessage,
    chatMessages,
    usingLocalDraft,
    executionState,
    executionResult,
    executionStartedBy,
    sendCodeChange,
    changeLanguage,
    changeTheme,
    sendChatMessage,
    runCode,
    leaveRoom,
    retryJoin,
    pushNotification,
  } = useRoomSession({ roomId: roomIdParam, username, mode, token, preferredLanguage, preferredTheme });

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stdin, setStdin] = useState('');
  const editorRef = useRef(null);
  const executionPanelRef = useRef(null);

  // Keep the address bar in sync once the server assigns/confirms the room
  // ID. This route has an optional :roomId segment, so this is a URL update
  // on the SAME component instance, not a remount - room session state
  // (join status, reconnect bookkeeping) survives it.
  useEffect(() => {
    if (roomId && roomId !== roomIdParam) {
      navigate(`/editor/${roomId}`, { replace: true, state: { username, mode: 'join' } });
    }
  }, [roomId, roomIdParam, navigate, username, mode]);

  function handleNameSubmit(e) {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    setUsername(trimmed);
  }

  function handleLeave() {
    leaveRoom();
    navigate('/');
  }

  function handleChangeLanguage(nextLanguage) {
    changeLanguage(nextLanguage);
    if (user) updatePreferences({ language: nextLanguage });
  }

  function handleChangeTheme(nextTheme) {
    changeTheme(nextTheme);
    if (user) updatePreferences({ theme: nextTheme });
  }

  const getCode = () => editorRef.current?.getValue() ?? '';
  const applyCode = (newCode) => editorRef.current?.applyLocalEdit(newCode);

  function handleRun() {
    if (!EXECUTABLE_LANGUAGES.has(language) || executionState === 'running') return;
    runCode(stdin);
  }

  function handleDownloadShortcutOrButton() {
    downloadFile(getCode(), language, roomId);
    pushNotification('File downloaded', 'info');
  }

  // Global shortcuts that must work regardless of focus (Ctrl/Cmd+S would
  // otherwise trigger the browser's save-page dialog; Ctrl/Cmd+Enter for Run
  // is handled separately, inside CollaborativeEditor, as a Monaco command
  // so it only fires while the editor itself has focus and never fights
  // Monaco's own keybindings).
  useEffect(() => {
    function handleKeyDown(e) {
      const meta = e.ctrlKey || e.metaKey;
      if (meta && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleDownloadShortcutOrButton();
      } else if (meta && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        executionPanelRef.current?.clearConsole();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, roomId]);

  if (!username) {
    return (
      <div className="flex min-h-full items-center justify-center bg-[var(--color-bg)] px-6">
        <form
          onSubmit={handleNameSubmit}
          className="w-full max-w-sm rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
        >
          <h1 className="font-display text-sm font-semibold text-[var(--color-text)]">
            {roomIdParam ? `Join room ${roomIdParam}` : 'Enter a display name'}
          </h1>
          <input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder="Your display name"
            maxLength={24}
            className="mt-4 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)]/60"
          />
          <button
            type="submit"
            className="mt-4 w-full rounded-lg px-4 py-2.5 text-sm font-semibold"
            style={{ backgroundColor: 'var(--color-accent)', color: '#0b0e14' }}
          >
            Continue
          </button>
        </form>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-full items-center justify-center bg-[var(--color-bg)] px-6">
        <div className="w-full max-w-sm rounded-2xl border border-[var(--color-danger)]/40 bg-[var(--color-surface)] p-6 text-center">
          <p className="text-sm text-[var(--color-danger)]">
            {errorMessage || 'Could not join this room.'}
          </p>
          <div className="mt-4 flex gap-2">
            <button
              onClick={retryJoin}
              className="flex-1 rounded-lg px-4 py-2 text-sm font-semibold"
              style={{ backgroundColor: 'var(--color-accent)', color: '#0b0e14' }}
            >
              Retry
            </button>
            <button
              onClick={() => navigate('/')}
              className="flex-1 rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm text-[var(--color-text)] hover:border-[var(--color-accent)]/50"
            >
              Back to home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // "joined" (fully synced) and "reconnecting" (was joined, connection blipped)
  // both render the editor - reconnecting just shows a banner over it, since
  // we may already have a local draft or last-known state worth keeping visible.
  if (status !== 'joined' && status !== 'reconnecting') {
    return (
      <div className="flex min-h-full items-center justify-center bg-[var(--color-bg)]">
        <p className="font-display text-sm text-[var(--color-text-muted)]">
          {isConnected ? 'Joining room…' : 'Connecting…'}
        </p>
      </div>
    );
  }

  return (
    <div data-theme={theme} className="flex h-full flex-col bg-[var(--color-bg)]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="hidden font-display text-sm font-semibold sm:inline">
            Code<span style={{ color: 'var(--color-accent)' }}>Sync</span>
          </span>
          {roomId && (
            <RoomIdChip
              roomId={roomId}
              onCopied={() => pushNotification('Room ID copied to clipboard', 'info')}
            />
          )}
          <LanguageSelector language={language} onChange={handleChangeLanguage} />
          <ThemeToggle theme={theme} onChange={handleChangeTheme} />
        </div>

        <div className="flex items-center gap-3">
          {status === 'reconnecting' && (
            <span className="font-display text-xs text-[var(--color-danger)]">
              Reconnecting…
            </span>
          )}
          <ConnectionStatus connectionState={connectionState} onReconnect={reconnectManually} />
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="rounded-full border border-[var(--color-border)] px-3 py-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] lg:hidden"
          >
            {participants.length} online
          </button>
          <button
            onClick={handleLeave}
            className="rounded-full border border-[var(--color-border)] px-3 py-1.5 text-xs text-[var(--color-text)] hover:border-[var(--color-danger)]/50 hover:text-[var(--color-danger)]"
          >
            Leave
          </button>
        </div>
      </header>

      {usingLocalDraft && (
        <div
          className="border-b border-[var(--color-border)] px-4 py-1.5 text-center text-xs"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-warning) 12%, transparent)',
            color: 'var(--color-warning)',
          }}
        >
          Showing your local draft while reconnecting — it'll sync automatically once the server responds.
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <Toolbar
            language={language}
            roomId={roomId}
            getCode={getCode}
            applyCode={applyCode}
            onLanguageDetected={handleChangeLanguage}
            pushNotification={pushNotification}
          />
          <div className="min-h-0 flex-1">
            <CollaborativeEditor
              ref={editorRef}
              syncSignal={codeSync}
              language={language}
              theme={theme}
              roomId={roomId}
              onLocalChange={sendCodeChange}
              onRunShortcut={handleRun}
              editorOptions={EDITOR_OPTIONS}
            />
          </div>
          <ExecutionPanel
            ref={executionPanelRef}
            executionState={executionState}
            executionResult={executionResult}
            executionStartedBy={executionStartedBy}
            language={language}
            stdin={stdin}
            onStdinChange={setStdin}
            canRun={EXECUTABLE_LANGUAGES.has(language)}
            unsupportedReason={
              !EXECUTABLE_LANGUAGES.has(language)
                ? `${language} can't be executed yet`
                : executionState === 'running'
                  ? 'A run is already in progress in this room'
                  : ''
            }
            onRun={handleRun}
          />
        </main>

        <div className="hidden lg:block">
          <SidePanel
            isOpen
            onClose={() => {}}
            roomId={roomId}
            participants={participants}
            currentSocketId={socket.id}
            currentUsername={username}
            language={language}
            theme={theme}
            connectionState={connectionState}
            chatMessages={chatMessages}
            onSendChat={sendChatMessage}
          />
        </div>
      </div>

      <div className="lg:hidden">
        <SidePanel
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          roomId={roomId}
          participants={participants}
          currentSocketId={socket.id}
          currentUsername={username}
          language={language}
          theme={theme}
          connectionState={connectionState}
          chatMessages={chatMessages}
          onSendChat={sendChatMessage}
        />
      </div>

      <ToastStack notifications={notifications} />
    </div>
  );
}