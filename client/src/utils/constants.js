export const SUPPORTED_LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'go', label: 'Go' },
];

export const SUPPORTED_THEMES = [
  { value: 'dark', label: 'Dark', monacoTheme: 'vs-dark' },
  { value: 'light', label: 'Light', monacoTheme: 'vs' },
];

export const DEFAULT_LANGUAGE = 'javascript';
export const DEFAULT_THEME = 'dark';

export function monacoThemeFor(theme) {
  return SUPPORTED_THEMES.find((t) => t.value === theme)?.monacoTheme ?? 'vs-dark';
}

// Mirrors the server's JUDGE0_LANGUAGE_IDS keys (server/utils/constants.js) -
// kept as a plain list here since the client only needs to know which
// languages CAN run, not the numeric Judge0 ids (the server owns those).
export const EXECUTABLE_LANGUAGES = new Set(['javascript', 'python', 'java', 'c', 'cpp', 'go']);

export const LANGUAGE_FILE_EXTENSIONS = {
  javascript: 'js',
  typescript: 'ts',
  python: 'py',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  go: 'go',
};

// Reverse lookup used when a user uploads a file - guesses the room language
// from the extension so the editor and Judge0 stay consistent with what was
// uploaded. Falls back to null (caller keeps the room's current language).
export const EXTENSION_TO_LANGUAGE = {
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  go: 'go',
  txt: null,
};

export const ALLOWED_UPLOAD_EXTENSIONS = ['js', 'ts', 'py', 'java', 'cpp', 'c', 'go', 'txt'];
