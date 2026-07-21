import { useRef } from 'react';
import { downloadFile, readUploadedFile } from '../utils/fileIO';
import { ALLOWED_UPLOAD_EXTENSIONS } from '../utils/constants';

const BLANK_TEMPLATES = {
  javascript: '// New file\n',
  typescript: '// New file\n',
  python: '# New file\n',
  java: '// New file\n',
  c: '// New file\n',
  cpp: '// New file\n',
  go: '// New file\n',
};

export default function Toolbar({
  language,
  roomId,
  getCode,
  applyCode,
  onLanguageDetected,
  pushNotification,
}) {
  const fileInputRef = useRef(null);

  function handleDownload() {
    const code = getCode();
    downloadFile(code, language, roomId);
    pushNotification('File downloaded', 'info');
  }

  function handleUploadClick() {
    fileInputRef.current?.click();
  }

  async function handleFileSelected(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file later
    if (!file) return;

    try {
      const { code, language: detectedLanguage } = await readUploadedFile(file);
      applyCode(code);
      if (detectedLanguage && detectedLanguage !== language) {
        onLanguageDetected(detectedLanguage);
      }
      pushNotification(`Loaded ${file.name}`, 'info');
    } catch (err) {
      pushNotification(err.message, 'error');
    }
  }

  function handleNewFile() {
    const current = getCode();
    if (current.trim().length > 0) {
      const confirmed = window.confirm('Start a new file? This replaces the current content for everyone in the room.');
      if (!confirmed) return;
    }
    applyCode(BLANK_TEMPLATES[language] ?? '');
    pushNotification('Started a new file', 'info');
  }

  function handleClear() {
    const current = getCode();
    if (current.trim().length === 0) return;
    const confirmed = window.confirm('Clear the editor? This removes all content for everyone in the room.');
    if (!confirmed) return;
    applyCode('');
    pushNotification('Editor cleared', 'info');
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-(--color-border) px-3 py-1.5">
      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_UPLOAD_EXTENSIONS.map((e) => `.${e}`).join(',')}
        onChange={handleFileSelected}
        className="hidden"
      />
      <ToolbarButton onClick={handleUploadClick} title="Upload a source file">
        Upload
      </ToolbarButton>
      <ToolbarButton onClick={handleDownload} title="Download current code (Ctrl/Cmd+S)">
        Download
      </ToolbarButton>
      <ToolbarButton onClick={handleNewFile} title="Start a blank file">
        New file
      </ToolbarButton>
      <ToolbarButton onClick={handleClear} title="Clear the editor">
        Clear
      </ToolbarButton>
    </div>
  );
}

function ToolbarButton({ onClick, title, children }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="rounded-md px-2.5 py-1 text-xs text-(--color-text-muted) hover:bg-(--color-border)/40 hover:text-(--color-text)"
    >
      {children}
    </button>
  );
}