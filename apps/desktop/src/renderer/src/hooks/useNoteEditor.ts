import { useCallback, useEffect, useRef } from 'react';
import {
  prepareSnippetBlocks,
  titleFromContent,
  toAssetDisplayUrl,
  type NoteContent,
  type NoteId,
  type NoteService,
} from '@umean-note/shared';
import { createEditor, type EditorCore } from 'umean/web';
import type { HeadingMode } from '../types';
import { contentToDisplayAssets, contentToPersistedAssets } from '../lib/assetSrc';
import { compressImageFile } from '../lib/compressImage';

type UseNoteEditorOptions = {
  service: NoteService;
  activeId: NoteId | null;
  setActiveId: (id: NoteId | null) => void;
  ready: boolean;
  workspace: boolean;
  headingMode: HeadingMode;
  onSaved: () => Promise<unknown>;
  onRequestInsertSnippet: () => void;
};

export function useNoteEditor({
  service,
  activeId,
  setActiveId,
  ready,
  workspace,
  headingMode,
  onSaved,
  onRequestInsertSnippet,
}: UseNoteEditorOptions) {
  const hostRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<EditorCore | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeIdRef = useRef<NoteId | null>(null);
  const hydratingRef = useRef(false);
  const headingModeRef = useRef(headingMode);
  const onRequestInsertSnippetRef = useRef(onRequestInsertSnippet);
  const insertCaretRef = useRef<{ from: number; to: number } | null>(null);

  activeIdRef.current = activeId;
  headingModeRef.current = headingMode;
  onRequestInsertSnippetRef.current = onRequestInsertSnippet;

  const cancelPendingSave = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
  }, []);

  const saveContent = useCallback(
    async (id: NoteId, json: NoteContent) => {
      const persisted = contentToPersistedAssets(json);
      await service.saveContent(id, persisted, titleFromContent(persisted));
      await onSaved();
    },
    [onSaved, service],
  );

  const persistCurrent = useCallback(async () => {
    const core = coreRef.current;
    const id = activeIdRef.current;
    cancelPendingSave();
    if (hydratingRef.current || !core || !id || !core.isDirty()) {
      return;
    }
    const json = core.getJSON() as NoteContent;
    core.markClean();
    const current = await service.get(id);
    if (!current) {
      return;
    }
    await saveContent(id, json);
  }, [cancelPendingSave, saveContent, service]);

  const insertSnippet = useCallback(
    async (snippetId: NoteId) => {
      const core = coreRef.current;
      const noteId = activeIdRef.current;
      if (!core || !noteId || headingModeRef.current !== 'document') {
        return false;
      }
      const snippet = await service.get(snippetId);
      if (!snippet || snippet.kind !== 'snippet') {
        return false;
      }
      const blocks = prepareSnippetBlocks(snippet.content);
      if (blocks.length === 0) {
        return false;
      }
      const ok = core.insertTemplate({ type: 'doc', content: blocks });
      if (!ok) {
        return false;
      }
      await service.citeSnippet(snippetId, noteId);
      await onSaved();
      insertCaretRef.current = null;
      core.focus();
      return true;
    },
    [onSaved, service],
  );

  const restoreInsertCaret = useCallback(() => {
    const core = coreRef.current;
    const caret = insertCaretRef.current;
    insertCaretRef.current = null;
    if (!core) {
      return;
    }
    if (caret) {
      const max = core.editor.state.doc.content.size;
      const from = Math.max(0, Math.min(caret.from, max));
      const to = Math.max(0, Math.min(caret.to, max));
      core.editor.chain().focus().setTextSelection({ from, to }).run();
      return;
    }
    core.focus();
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !ready || !workspace) {
      return;
    }

    hydratingRef.current = true;
    const core = createEditor({
      element: host,
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
      editorProps: {
        attributes: {
          spellcheck: 'false',
        },
      },
      extensionOptions: {
        locale: 'zh-CN',
        headingPolicy: {
          mode: headingMode,
        },
        upload: {
          onImageUpload: async ({ file }) => {
            const noteId = activeIdRef.current;
            if (noteId == null) {
              return null;
            }
            const bytes = await compressImageFile(file);
            const relativeKey = await window.umeanNote.assets.save(bytes, noteId);
            return { src: toAssetDisplayUrl(relativeKey), alt: file.name };
          },
        },
        slash: {
          extendItems: [
            {
              id: 'insertSnippet',
              action: 'setParagraph',
              title: '插入随记',
              keywords: ['随记', 'snippet', '笔记', '引用'],
              group: 'insert',
              needsRequest: true,
              when: () =>
                headingModeRef.current === 'document' && activeIdRef.current !== null,
            },
          ],
          onRequest: (ctx) => {
            if (ctx.item.id !== 'insertSnippet') {
              return false;
            }
            ctx.dismiss();
            const { from, to } = ctx.editor.state.selection;
            insertCaretRef.current = { from, to };
            onRequestInsertSnippetRef.current();
            return true;
          },
        },
      },
      onUpdate: ({ json }: { json: NoteContent }) => {
        if (hydratingRef.current) {
          return;
        }
        const editor = coreRef.current;
        const id = activeIdRef.current;
        if (!editor?.isDirty() || !id) {
          return;
        }
        if (saveTimer.current) {
          clearTimeout(saveTimer.current);
        }
        saveTimer.current = setTimeout(() => {
          saveTimer.current = null;
          const snapshot = JSON.stringify(json);
          void service.get(id).then((note) => {
            if (!note) {
              return;
            }
            return saveContent(id, json).then(() => {
              const current = coreRef.current;
              if (current && JSON.stringify(current.getJSON()) === snapshot) {
                current.markClean();
              }
            });
          });
        }, 400);
      },
    });

    coreRef.current = core;

    return () => {
      cancelPendingSave();
      core.destroy();
      coreRef.current = null;
    };
  }, [cancelPendingSave, headingMode, ready, saveContent, service, workspace]);

  useEffect(() => {
    const core = coreRef.current;
    if (!core || !ready || !workspace || !activeId) {
      return;
    }

    let cancelled = false;
    hydratingRef.current = true;
    void service.get(activeId).then((note) => {
      if (cancelled) {
        return;
      }
      if (!note || activeIdRef.current !== note.id) {
        hydratingRef.current = false;
        if (!note) {
          setActiveId(null);
        }
        return;
      }
      hydratingRef.current = true;
      core.setJSON(contentToDisplayAssets(note.content));
      hydratingRef.current = false;
    });

    return () => {
      cancelled = true;
    };
  }, [activeId, ready, setActiveId, workspace, headingMode, service]);

  return { hostRef, persistCurrent, cancelPendingSave, insertSnippet, restoreInsertCaret };
}
