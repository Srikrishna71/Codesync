import { useCallback, useEffect, useRef, useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { getOrCreateClientId } from '../utils/clientId';
import { saveSession, clearSession } from '../utils/session';
import { loadDraft, clearDraft } from '../utils/autoSave';
import { DEFAULT_LANGUAGE, DEFAULT_THEME } from '../utils/constants';

const NOTIFICATION_TTL = 4000;

/**
 * Drives the whole lifecycle of a room membership: initial create/join,
 * automatic rejoin on reconnect, code/language/theme sync, chat, and
 * participant state.
 *
 * Code sync is deliberately NOT exposed as a plain `code` value meant to be
 * fed into a controlled Monaco `value` prop - that reintroduces cursor-jump
 * and feedback-loop bugs. Instead we expose `codeSync`, a {code, version}
 * pair that only changes when the server is the source of truth (initial
 * join, rejoin, another participant's edit, or a local-draft fallback while
 * offline). The editor component applies it imperatively and preserves
 * cursor position itself; see components/CollaborativeEditor.jsx.
 *
 * @param {Object} opts
 * @param {string|undefined} opts.roomId  present when joining a known room, undefined when creating
 * @param {string} opts.username
 * @param {'create'|'join'} opts.mode
 */
export function useRoomSession({ roomId, username, mode, token, preferredLanguage, preferredTheme }) {
  const { socket, isConnected, connectionState, reconnectManually } = useSocket();

  const tokenRef = useRef(token);
  tokenRef.current = token;

  const [status, setStatus] = useState('connecting'); // connecting | joining | joined | reconnecting | error
  const [activeRoomId, setActiveRoomId] = useState(roomId ?? null);
  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [participants, setParticipants] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [errorMessage, setErrorMessage] = useState(null);
  const [codeSync, setCodeSync] = useState({ code: '', version: 0 });
  const [chatMessages, setChatMessages] = useState([]);
  const [usingLocalDraft, setUsingLocalDraft] = useState(false);
  const [executionState, setExecutionState] = useState('idle'); // idle | running | completed | failed
  const [executionResult, setExecutionResult] = useState(null);
  const [executionStartedBy, setExecutionStartedBy] = useState(null);

  // Refs so the connect/reconnect effect (gated only on `isConnected`) can
  // always read the latest values without re-subscribing on every change.
  const usernameRef = useRef(username);
  usernameRef.current = username;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const roomIdRef = useRef(roomId ?? null);
  const clientIdRef = useRef(getOrCreateClientId());
  const hasEverJoinedRef = useRef(false);
  const hasLeftRef = useRef(false);
  const versionRef = useRef(0);
  const joinTimeoutRef = useRef(null);

  function clearJoinTimeout() {
    if (joinTimeoutRef.current) {
      clearTimeout(joinTimeoutRef.current);
      joinTimeoutRef.current = null;
    }
  }

  // Always cleared on unmount so a late timeout firing never touches state
  // after the component is gone.
  useEffect(() => clearJoinTimeout, []);

  const pushNotification = useCallback((text, tone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setNotifications((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, NOTIFICATION_TTL);
  }, []);

  const bumpCodeSync = useCallback((code) => {
    versionRef.current += 1;
    setCodeSync({ code, version: versionRef.current });
  }, []);

  // If the server hasn't answered within a beat, fall back to whatever we
  // last saved locally for this room so a refresh during an outage doesn't
  // show a blank editor. The moment real server state arrives it always
  // overwrites this - server truth wins, never the other way around.
  useEffect(() => {
    if (status === 'joined' || hasEverJoinedRef.current) return;
    if (!roomIdRef.current && !roomId) return;

    const timer = setTimeout(() => {
      if (hasEverJoinedRef.current) return;
      const draft = loadDraft(roomId ?? roomIdRef.current);
      if (draft) {
        setUsingLocalDraft(true);
        bumpCodeSync(draft.code);
      }
    }, 2500);

    return () => clearTimeout(timer);
  }, [status, roomId, bumpCodeSync]);

  // Guards the effect below against React StrictMode's dev-mode double
  // invocation of effects on mount. Set synchronously the first time we act
  // on a connection, so a synchronous duplicate call (StrictMode's echo,
  // which reruns with isConnected unchanged) is a no-op. Reset only when the
  // connection actually drops - a genuine reconnect always has a real
  // isConnected: true -> false -> true transition in between, which this
  // does observe, unlike a StrictMode double-invoke.
  const hasRequestedForThisConnectionRef = useRef(false);
  useEffect(() => {
    if (!isConnected) hasRequestedForThisConnectionRef.current = false;
  }, [isConnected]);

  const JOIN_TIMEOUT_MS = 12000;

  function attemptJoin() {
    if (!usernameRef.current || hasLeftRef.current) return;

    setErrorMessage(null);
    setStatus((prev) => (prev === 'joined' ? 'reconnecting' : 'joining'));

    clearJoinTimeout();
    joinTimeoutRef.current = setTimeout(() => {
      if (hasEverJoinedRef.current) return; // already succeeded in the meantime
      setStatus('error');
      setErrorMessage('Unable to connect to the room. Please check your connection and try again.');
    }, JOIN_TIMEOUT_MS);

    if (!hasEverJoinedRef.current && modeRef.current === 'create') {
      socket.emit('create-room', {
        username: usernameRef.current,
        clientId: clientIdRef.current,
        token: tokenRef.current,
        language: preferredLanguage,
        theme: preferredTheme,
      });
    } else {
      socket.emit('join-room', {
        roomId: roomIdRef.current,
        username: usernameRef.current,
        clientId: clientIdRef.current,
        token: tokenRef.current,
      });
    }
  }

  // Fires on the initial connect, on every reconnect (isConnected going
  // false -> true again), AND whenever `username` transitions from unset to
  // set. That last one matters for a direct room-URL visit: the socket is
  // typically already connected by the time the page loads, but there's no
  // username yet (the name-entry form hasn't been filled in) - without
  // `username` in this dependency array, submitting that form never
  // re-triggered this effect, so join-room was never emitted and the UI was
  // stuck on "Joining room..." forever. This was the root cause.
  useEffect(() => {
    if (!isConnected || !usernameRef.current || hasLeftRef.current) return;
    if (hasRequestedForThisConnectionRef.current) return;
    hasRequestedForThisConnectionRef.current = true;
    attemptJoin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, socket, username, preferredLanguage, preferredTheme]);

  /**
   * Lets the UI recover from the join-timeout (or any error) without a full
   * page refresh, per the "Retry" button requirement. If the socket is
   * currently disconnected, this kicks a manual reconnect - the effect
   * above will then re-attempt automatically once isConnected flips back to
   * true. If it's already connected, it just re-attempts directly.
   */
  function retryJoin() {
    hasRequestedForThisConnectionRef.current = false;
    if (!isConnected) {
      reconnectManually();
    } else {
      hasRequestedForThisConnectionRef.current = true;
      attemptJoin();
    }
  }

  useEffect(() => {
    function handleRoomCreated(data) {
      clearJoinTimeout();
      hasEverJoinedRef.current = true;
      roomIdRef.current = data.roomId;
      setActiveRoomId(data.roomId);
      setLanguage(data.language);
      setTheme(data.theme);
      setParticipants(data.participants);
      setChatMessages(data.messages ?? []);
      setUsingLocalDraft(false);
      bumpCodeSync(data.code);
      setStatus('joined');
      saveSession({ roomId: data.roomId, username: usernameRef.current });
    }

    function handleRoomJoined(data) {
      clearJoinTimeout();
      hasEverJoinedRef.current = true;
      roomIdRef.current = data.roomId;
      setActiveRoomId(data.roomId);
      setLanguage(data.language);
      setTheme(data.theme);
      setParticipants(data.participants);
      setChatMessages(data.messages ?? []);
      setUsingLocalDraft(false);
      bumpCodeSync(data.code);
      setStatus('joined');
      saveSession({ roomId: data.roomId, username: usernameRef.current });
    }

    function handleCodeUpdated(data) {
      setUsingLocalDraft(false);
      bumpCodeSync(data.code);
    }

    function handleParticipantsUpdated(data) {
      setParticipants(data.participants);
    }

    function handleUserJoined(data) {
      pushNotification(`${data.username} joined the room`, 'join');
    }

    function handleUserLeft(data) {
      pushNotification(`${data.username} left the room`, 'leave');
    }

    function handleLanguageChanged(data) {
      setLanguage(data.language);
      pushNotification(`Language changed to ${data.language}`, 'info');
    }

    function handleThemeChanged(data) {
      setTheme(data.theme);
      pushNotification(`Theme changed to ${data.theme}`, 'info');
    }

    function handleChatMessage(message) {
      setChatMessages((prev) => [...prev, message]);
    }

    function handleExecutionStarted(data) {
      setExecutionState('running');
      setExecutionStartedBy(data.startedBy);
      setExecutionResult(null);
    }

    function handleExecutionCompleted(data) {
      setExecutionState('completed');
      setExecutionResult({ ...data, executedAt: Date.now() });
    }

    function handleExecutionFailed(data) {
      setExecutionState('failed');
      setExecutionResult({ message: data.message, executedAt: Date.now() });
      pushNotification(data.message, 'error');
    }

    function handleError(err) {
      clearJoinTimeout();
      if (!hasEverJoinedRef.current) {
        setStatus('error');
      }
      // The server's raw message ('Room "xxx" does not exist.') is accurate
      // but not the copy asked for; substitute the specific requested
      // wording for this one well-known case, and use the server's message
      // as-is for everything else.
      const message = err.code === 'ROOM_NOT_FOUND' ? 'Room not found or has expired.' : err.message;
      setErrorMessage(message);
      pushNotification(message, 'error');
    }

    socket.on('room-created', handleRoomCreated);
    socket.on('room-joined', handleRoomJoined);
    socket.on('code-updated', handleCodeUpdated);
    socket.on('participants-updated', handleParticipantsUpdated);
    socket.on('user-joined', handleUserJoined);
    socket.on('user-left', handleUserLeft);
    socket.on('language-changed', handleLanguageChanged);
    socket.on('theme-changed', handleThemeChanged);
    socket.on('new-message', handleChatMessage);
    socket.on('execution-started', handleExecutionStarted);
    socket.on('execution-completed', handleExecutionCompleted);
    socket.on('execution-failed', handleExecutionFailed);
    socket.on('error', handleError);

    return () => {
      socket.off('room-created', handleRoomCreated);
      socket.off('room-joined', handleRoomJoined);
      socket.off('code-updated', handleCodeUpdated);
      socket.off('participants-updated', handleParticipantsUpdated);
      socket.off('user-joined', handleUserJoined);
      socket.off('user-left', handleUserLeft);
      socket.off('language-changed', handleLanguageChanged);
      socket.off('theme-changed', handleThemeChanged);
      socket.off('new-message', handleChatMessage);
      socket.off('execution-started', handleExecutionStarted);
      socket.off('execution-completed', handleExecutionCompleted);
      socket.off('execution-failed', handleExecutionFailed);
      socket.off('error', handleError);
    };
  }, [socket, pushNotification, bumpCodeSync]);

  // Reflect a dropped connection immediately so the UI can show
  // "Reconnecting..." instead of silently looking joined while dead.
  useEffect(() => {
    if (!isConnected) {
      setStatus((prev) => (prev === 'joined' ? 'reconnecting' : prev));
    }
  }, [isConnected]);

  // Surface connection drops/restores as toasts too, not just the status pill.
  const prevConnectionStateRef = useRef(connectionState);
  useEffect(() => {
    const prev = prevConnectionStateRef.current;
    if (prev !== connectionState) {
      if (connectionState === 'reconnecting' && prev === 'connected') {
        pushNotification('Connection lost — reconnecting…', 'error');
      } else if (connectionState === 'connected' && (prev === 'reconnecting' || prev === 'disconnected')) {
        pushNotification('Reconnected', 'join');
      } else if (connectionState === 'disconnected') {
        pushNotification('Disconnected — check your network', 'error');
      }
      prevConnectionStateRef.current = connectionState;
    }
  }, [connectionState, pushNotification]);

  const sendCodeChange = useCallback(
    (nextCode) => {
      if (!activeRoomId) return;
      socket.emit('code-change', { roomId: activeRoomId, code: nextCode });
    },
    [socket, activeRoomId]
  );

  const changeLanguage = useCallback(
    (nextLanguage) => {
      if (!activeRoomId) return;
      setLanguage(nextLanguage); // optimistic: server never echoes this back to us
      socket.emit('change-language', { roomId: activeRoomId, language: nextLanguage });
    },
    [socket, activeRoomId]
  );

  const changeTheme = useCallback(
    (nextTheme) => {
      if (!activeRoomId) return;
      setTheme(nextTheme); // optimistic: server never echoes this back to us
      socket.emit('change-theme', { roomId: activeRoomId, theme: nextTheme });
    },
    [socket, activeRoomId]
  );

  const sendChatMessage = useCallback(
    (text) => {
      if (!activeRoomId || !text.trim()) return;
      socket.emit('send-message', { roomId: activeRoomId, text: text.trim() });
    },
    [socket, activeRoomId]
  );

  const runCode = useCallback(
    (stdin) => {
      if (!activeRoomId) return;
      // No client-side "already running" guard here on purpose - the server
      // is the single source of truth for the one-job-per-room lock (two
      // participants could race a click at the same instant; only the
      // server can arbitrate that). We just forward the request and let the
      // resulting execution-started/EXECUTION_IN_PROGRESS error drive the UI.
      socket.emit('run-code', { roomId: activeRoomId, stdin: stdin ?? '' });
    },
    [socket, activeRoomId]
  );

  const leaveRoom = useCallback(() => {
    if (hasLeftRef.current || !activeRoomId) return;
    hasLeftRef.current = true;
    socket.emit('leave-room', { roomId: activeRoomId });
    clearSession();
    clearDraft(activeRoomId);
  }, [socket, activeRoomId]);

  return {
    status,
    connectionState,
    roomId: activeRoomId,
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
  };
}