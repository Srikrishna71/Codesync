import { ALLOWED_UPLOAD_EXTENSIONS, LANGUAGE_FILE_EXTENSIONS, EXTENSION_TO_LANGUAGE } from './constants';

const MAX_UPLOAD_SIZE_BYTES = 1_000_000; // 1MB - generous for source files, keeps the room's code sane

export function downloadFile(code, language, roomId) {
  const extension = LANGUAGE_FILE_EXTENSIONS[language] ?? 'txt';
  const filename = `codesync-${roomId ?? 'snippet'}.${extension}`;
  const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Reads an uploaded File into {code, language}. language is null if the
 * extension doesn't map to one of our supported languages (e.g. .txt) - the
 * caller keeps the room's current language in that case.
 * Throws a plain Error with a user-facing message on rejection.
 */
export function readUploadedFile(file) {
  return new Promise((resolve, reject) => {
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!extension || !ALLOWED_UPLOAD_EXTENSIONS.includes(extension)) {
      reject(new Error(`Unsupported file type ".${extension ?? ''}". Allowed: ${ALLOWED_UPLOAD_EXTENSIONS.map((e) => `.${e}`).join(', ')}`));
      return;
    }
    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      reject(new Error('File is too large (max 1MB).'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        code: String(reader.result ?? ''),
        language: EXTENSION_TO_LANGUAGE[extension] ?? null,
      });
    };
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsText(file);
  });
}
