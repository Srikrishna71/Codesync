import { useState } from 'react';
import ParticipantsSidebar from './ParticipantsSidebar';
import ChatPanel from './ChatPanel';
import { SUPPORTED_LANGUAGES } from '../utils/constants';

function languageLabel(value) {
  return SUPPORTED_LANGUAGES.find((l) => l.value === value)?.label ?? value;
}

export default function SidePanel({
  isOpen,
  onClose,
  roomId,
  participants,
  currentSocketId,
  currentUsername,
  language,
  theme,
  connectionState,
  chatMessages,
  onSendChat,
}) {
  const [tab, setTab] = useState('participants');

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed right-0 top-0 z-30 flex h-full w-full max-w-80 shrink-0 flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] transition-transform duration-200 lg:static lg:z-auto lg:w-80 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-[var(--color-text)]">Room info</h2>
          <button
            onClick={onClose}
            className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] lg:hidden"
            aria-label="Close panel"
          >
            ✕
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-b border-[var(--color-border)] px-4 py-3 text-xs">
          <dt className="text-[var(--color-text-muted)]">Room ID</dt>
          <dd className="truncate text-right font-display text-[var(--color-text)]">{roomId}</dd>
          <dt className="text-[var(--color-text-muted)]">Participants</dt>
          <dd className="text-right text-[var(--color-text)]">{participants.length}</dd>
          <dt className="text-[var(--color-text-muted)]">Language</dt>
          <dd className="text-right text-[var(--color-text)]">{languageLabel(language)}</dd>
          <dt className="text-[var(--color-text-muted)]">Theme</dt>
          <dd className="text-right capitalize text-[var(--color-text)]">{theme}</dd>
          <dt className="text-[var(--color-text-muted)]">Status</dt>
          <dd className="text-right capitalize text-[var(--color-text)]">{connectionState}</dd>
        </dl>

        <div className="flex border-b border-[var(--color-border)]">
          <button
            onClick={() => setTab('participants')}
            className={`flex-1 py-2.5 text-xs font-semibold ${
              tab === 'participants'
                ? 'border-b-2 text-[var(--color-text)]'
                : 'text-[var(--color-text-muted)]'
            }`}
            style={tab === 'participants' ? { borderColor: 'var(--color-accent)' } : undefined}
          >
            Participants — {participants.length}
          </button>
          <button
            onClick={() => setTab('chat')}
            className={`flex-1 py-2.5 text-xs font-semibold ${
              tab === 'chat' ? 'border-b-2 text-[var(--color-text)]' : 'text-[var(--color-text-muted)]'
            }`}
            style={tab === 'chat' ? { borderColor: 'var(--color-accent)' } : undefined}
          >
            Chat
          </button>
        </div>

        <div className="min-h-0 flex-1">
          {tab === 'participants' ? (
            <ParticipantsSidebar participants={participants} currentSocketId={currentSocketId} />
          ) : (
            <ChatPanel messages={chatMessages} onSend={onSendChat} currentUsername={currentUsername} />
          )}
        </div>
      </aside>
    </>
  );
}