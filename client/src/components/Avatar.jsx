import { initials, presenceColor } from '../utils/presenceColor';

export default function Avatar({ username, size = 32 }) {
  const color = presenceColor(username);

  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-display text-xs font-semibold"
      style={{
        width: size,
        height: size,
        backgroundColor: `${color}22`,
        color,
        border: `1px solid ${color}55`,
      }}
      title={username}
    >
      {initials(username)}
    </div>
  );
}
