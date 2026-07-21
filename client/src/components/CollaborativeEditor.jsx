import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { saveDraft } from '../utils/autoSave';
import { monacoThemeFor } from '../utils/constants';

/**
 * Replaces the model's full content while preserving the cursor by absolute
 * character offset (stable across the replace, unlike line/column - see the
 * remote-sync effect below for the full rationale). Shared by both the
 * remote-sync path and the imperative local-edit path (upload/new file/clear),
 * so both get the same cursor-safe behavior for free.
 */
function replacePreservingCursor(editor, model, newText) {
  const previousPosition = editor.getPosition();
  const previousOffset = previousPosition ? model.getOffsetAt(previousPosition) : null;
  const previousScrollTop = editor.getScrollTop();

  const fullRange = model.getFullModelRange();
  model.pushEditOperations([], [{ range: fullRange, text: newText }], () => null);

  if (previousOffset !== null) {
    const clampedOffset = Math.min(previousOffset, model.getValueLength());
    editor.setPosition(model.getPositionAt(clampedOffset));
  }
  editor.setScrollTop(previousScrollTop);
}

/**
 * Why uncontrolled: passing a constantly-changing `code` as Monaco's
 * controlled `value` prop makes @monaco-editor/react diff and reset the
 * model on every render, which is what caused cursor jumps in earlier
 * testing. Instead we mount once with `defaultValue`, keep our own ref to
 * the editor instance, and apply remote updates by hand - saving and
 * restoring the cursor/scroll position around the edit so typing elsewhere
 * in the document doesn't yank the caret to the wrong spot.
 *
 * `syncSignal` = {code, version}. version only increments for
 * server-originated content (initial join, rejoin, another user's edit, or
 * the local-draft fallback) - never for the local user's own keystrokes -
 * so this effect only fires when there's something genuinely remote/external
 * to apply.
 *
 * Exposes an imperative handle (getValue/applyLocalEdit) so parent
 * components can drive the editor for actions that don't originate from
 * typing - file upload, "New file", and "Clear" - without reintroducing a
 * controlled `value` prop.
 */
const CollaborativeEditor = forwardRef(function CollaborativeEditor(
  { syncSignal, language, theme, roomId, onLocalChange, onRunShortcut, editorOptions },
  forwardedRef
) {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const appliedVersionRef = useRef(0);
  const applyingRemoteRef = useRef(false);
  const onRunShortcutRef = useRef(onRunShortcut);
  onRunShortcutRef.current = onRunShortcut;

  function handleMount(editor, monaco) {
    editorRef.current = editor;
    monacoRef.current = monaco;
    appliedVersionRef.current = syncSignal.version;

    // Ctrl/Cmd+Enter to run. Registered as a Monaco command (not a window
    // keydown listener) so it only fires while the editor has focus and
    // never fights Monaco's own keybindings.
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      onRunShortcutRef.current?.();
    });
  }

  useImperativeHandle(forwardedRef, () => ({
    getValue: () => editorRef.current?.getModel()?.getValue() ?? '',
    applyLocalEdit: (newCode) => {
      const editor = editorRef.current;
      const model = editor?.getModel();
      if (!editor || !model) return;
      if (model.getValue() === newCode) return;
      // Deliberately NOT setting applyingRemoteRef here: this is a local
      // user action (upload/clear/new file) and its resulting onChange
      // should flow through normally and broadcast, exactly like typing
      // would.
      replacePreservingCursor(editor, model, newCode);
    },
  }));

  // Apply a server-originated code update without disturbing the cursor.
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (syncSignal.version === appliedVersionRef.current) return;

    const model = editor.getModel();
    if (!model) return;

    appliedVersionRef.current = syncSignal.version;

    if (model.getValue() === syncSignal.code) return; // nothing to do

    applyingRemoteRef.current = true;
    replacePreservingCursor(editor, model, syncSignal.code);
  }, [syncSignal]);

  function handleChange(value) {
    if (applyingRemoteRef.current) {
      // This onChange fired because of the remote edit above, not the user
      // typing. Swallow it so we never re-broadcast another user's own
      // change back to the server - that's the recursive-update loop.
      applyingRemoteRef.current = false;
      return;
    }
    const nextValue = value ?? '';
    saveDraft(roomId, nextValue);
    onLocalChange(nextValue);
  }

  return (
    <Editor
      height="100%"
      language={language}
      theme={monacoThemeFor(theme)}
      defaultValue={syncSignal.code}
      onMount={handleMount}
      onChange={handleChange}
      options={editorOptions}
    />
  );
});

export default CollaborativeEditor;