// Shared whitelist of supported Monaco language ids. Kept small and explicit
// so change-language can be validated server-side rather than trusting
// whatever string a client sends.
export const SUPPORTED_LANGUAGES = [
  'javascript',
  'typescript',
  'python',
  'java',
  'c',
  'cpp',
  'go',
];

export const SUPPORTED_THEMES = ['dark', 'light'];

export const MAX_CHAT_HISTORY = 200;
export const MAX_CHAT_MESSAGE_LENGTH = 2000;
export const MAX_INITIAL_CODE_LENGTH = 50_000;

// Judge0 CE default language ids for the languages Phase 3 supports running.
// Not every editor language is executable (e.g. TypeScript has no entry here
// deliberately - Judge0's TS runtime is inconsistent across instances, and
// the brief only asks for these six).
export const JUDGE0_LANGUAGE_IDS = {
  javascript: 63, // Node.js
  python: 71, // Python 3
  java: 62,
  c: 50, // GCC
  cpp: 54, // G++
  go: 60,
};

export const MAX_STDIN_LENGTH = 10_000;
export const MAX_EXECUTION_SOURCE_LENGTH = 20_000;
