import Avatar from './Avatar';
import { presenceColor } from '../utils/presenceColor';

export default function ParticipantsSidebar({ participants, currentSocketId }) {
  return (
    <ul className="flex flex-col gap-1 px-2 py-2">
      {participants.map((p) => (
        <li
          key={p.socketId}
          className="animate-slide-in flex items-center gap-3 rounded-lg border border-transparent px-2 py-2 hover:border-[var(--color-border)]"
        >
          <Avatar username={p.username} />
          <span className="flex min-w-0 items-center gap-1.5 truncate text-sm text-[var(--color-text)]">
            <span className="truncate">{p.username}</span>
            {p.socketId === currentSocketId && (
              <span className="shrink-0 text-xs text-[var(--color-text-muted)]">(you)</span>
            )}
            {p.isOwner && (
              <span className="shrink-0 text-xs" title="Room owner">
                👑
              </span>
            )}
          </span>
          <span
            className="pulse-dot ml-auto h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: presenceColor(p.username) }}
            title="Online"
          />
        </li>
      ))}
    </ul>
  );
}
