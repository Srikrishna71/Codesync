// A small, high-contrast palette against the dark editor chrome.
// Each participant is assigned one deterministically, so their color
// stays consistent everywhere they appear: sidebar, toasts, avatar.
const PALETTE = [
  '#5eead4', // teal
  '#a78bfa', // violet
  '#fbbf24', // amber
  '#fb7185', // rose
  '#a3e635', // lime
  '#38bdf8', // sky
  '#f472b6', // pink
  '#fb923c', // orange
];

export function presenceColor(username = '') {
  let hash = 0;
  for (let i = 0; i < username.length; i += 1) {
    hash = (hash * 31 + username.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

export function initials(username = '') {
  const trimmed = username.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
