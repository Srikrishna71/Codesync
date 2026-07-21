import { useEffect, useRef, useState } from 'react';
import Avatar from './Avatar';
import { presenceColor } from '../utils/presenceColor';

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ChatPanel({ messages, onSend, currentUsername }) {
  const [draft, setDraft] = useState('');
  const listRef = useRef(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleSend() {
    if (!draft.trim()) return;
    onSend(draft);
    setDraft('');
  }

  return (
    <div className="flex h-full flex-col">
      <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-3">
        {messages.length === 0 && (
          <p className="mt-6 text-center text-xs text-[var(--color-text-muted)]">
            No messages yet — say hello.
          </p>
        )}

        <div className="flex flex-col gap-2.5">
          {messages.map((m) =>
            m.type === 'system' ? (
              <div key={m.id} className="text-center text-[11px] text-[var(--color-text-muted)]">
                {m.text}
              </div>
            ) : (
              <div key={m.id} className="flex items-start gap-2">
                <Avatar username={m.username} size={26} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5">
                    <span
                      className="truncate text-xs font-semibold"
                      style={{ color: presenceColor(m.username) }}
                    >
                      {m.username === currentUsername ? 'You' : m.username}
                    </span>
                    <span className="text-[10px] text-[var(--color-text-muted)]">
                      {formatTime(m.timestamp)}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-sm text-[var(--color-text)]">
                    {m.text}
                  </p>
                </div>
              </div>
            )
          )}
        </div>
      </div>

      <div className="border-t border-[var(--color-border)] p-3">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message the room… (Enter to send, Shift+Enter for a new line)"
          rows={2}
          maxLength={2000}
          className="w-full resize-none rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)]/60"
        />
      </div>
    </div>
  );
}
