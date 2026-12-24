import { useCallback, useEffect, useRef } from 'react';
import {
  emptyDoc,
  titleFromContent,
  type NoteContent,
  type NoteId,
  type NoteService,
} from '@umean-note/shared';
import type { EditorBridge } from '@10play/tentap-editor';
import { contentToDisplayAssets, contentToPersistedAssets } from '../lib/assets';

type UseMobileEditorOptions = {
  editor: EditorBridge;
  service: NoteService | null;
  activeId: NoteId | null;
  enabled: boolean;
  imageEpoch?: number;
  onSaved?: () => Promise<unknown> | unknown;
};

export function useMobileEditor({
  editor,
  service,
  activeId,
  enabled,
  imageEpoch = 0,
  onSaved,
}: UseMobileEditorOptions) {
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeIdRef = useRef<NoteId | null>(null);
  const hydratingRef = useRef(false);
  const dirtyRef = useRef(false);
  const serviceRef = useRef(service);
  const onSavedRef = useRef(onSaved);

  activeIdRef.current = activeId;
  serviceRef.current = service;
  onSavedRef.current = onSaved;

  const cancelPendingSave = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
  }, []);

  const persistCurrent = useCallback(async () => {
    const svc = serviceRef.current;
    const id = activeIdRef.current;
    cancelPendingSave();
    if (hydratingRef.current || !svc || !id || !enabled) {
      return;
    }
    try {
      const json = (await editor.getJSON()) as NoteContent;
      const persisted = contentToPersistedAssets(json);
      const current = await svc.get(id);
      if (!current) {
        return;
      }
      await svc.saveContent(id, persisted, titleFromContent(persisted));
      dirtyRef.current = false;
      await onSavedRef.current?.();
    } catch {
      /* WebView may not be ready yet */
    }
  }, [cancelPendingSave, editor, enabled]);

  const scheduleSave = useCallback(() => {
    if (hydratingRef.current || !enabled || !activeIdRef.current) {
      return;
    }
    dirtyRef.current = true;
    cancelPendingSave();
    saveTimer.current = setTimeout(() => {
      void persistCurrent();
    }, 600);
  }, [cancelPendingSave, enabled, persistCurrent]);

  useEffect(() => {
    if (!enabled || !service || !activeId) {
      return;
    }
    let cancelled = false;
    void (async () => {
      if (imageEpoch > 0 && dirtyRef.current) {
        return;
      }
      hydratingRef.current = true;
      cancelPendingSave();
      try {
        const note = await service.get(activeId);
        if (cancelled || !note) {
          return;
        }
        const raw = note.content?.type ? note.content : emptyDoc;
        const display = await contentToDisplayAssets(raw);
        if (cancelled) {
          return;
        }
        editor.setContent(display);
        dirtyRef.current = false;
      } finally {
        // Allow bridge to apply content before treating updates as dirty.
        setTimeout(() => {
          if (!cancelled) {
            hydratingRef.current = false;
          }
        }, 120);
      }
    })();
    return () => {
      cancelled = true;
      hydratingRef.current = false;
    };
  }, [activeId, cancelPendingSave, editor, enabled, service, imageEpoch]);

  return {
    persistCurrent,
    cancelPendingSave,
    scheduleSave,
  };
}
