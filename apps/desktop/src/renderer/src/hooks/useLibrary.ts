import { useCallback, useEffect, useMemo, useState, type MutableRefObject } from 'react';
import type { Note, NoteId } from '@umean-note/shared';
import { createNoteService } from '../lib/noteService';
import { renameWithPrompt } from '../lib/prompt';
import type { EditorBridge, HeadingMode, Section } from '../types';

export function useLibrary(editorRef: MutableRefObject<EditorBridge>) {
  const service = useMemo(() => createNoteService(), []);
  const [items, setItems] = useState<Note[]>([]);
  const [section, setSection] = useState<Section>('library');
  const [activeBookId, setActiveBookId] = useState<NoteId | null>(null);
  const [activeId, setActiveId] = useState<NoteId | null>(null);
  const [ready, setReady] = useState(false);
  const [insertPickerOpen, setInsertPickerOpen] = useState(false);

  const inBook = section === 'library' && activeBookId !== null;
  const workspace = section === 'snippets' || inBook;
  const headingMode: HeadingMode = section === 'snippets' ? 'chunk' : 'document';

  const shelves = useMemo(
    () => items.filter((item) => item.kind === 'shelf').sort((a, b) => a.title.localeCompare(b.title, 'zh')),
    [items],
  );
  const snippets = useMemo(
    () => items.filter((item) => item.kind === 'snippet'),
    [items],
  );
  const books = useMemo(
    () => items.filter((item) => item.kind === 'book'),
    [items],
  );
  const notes = useMemo(
    () => items.filter((item) => item.kind === 'note'),
    [items],
  );
  const bookNotes = useMemo(
    () => notes.filter((item) => item.parentId === activeBookId),
    [notes, activeBookId],
  );
  const activeBook = items.find((item) => item.id === activeBookId) ?? null;
  const sidebarItems = section === 'snippets' ? snippets : bookNotes;

  const refresh = useCallback(async () => {
    const list = await service.list();
    setItems(list);
    return list;
  }, [service]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await service.seedIfEmpty();
      if (cancelled) {
        return;
      }
      await refresh();
      if (!cancelled) {
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh, service]);

  const selectItem = (id: NoteId) => {
    if (id === activeId) {
      return;
    }
    void editorRef.current.persistCurrent();
    setActiveId(id);
  };

  const openBook = (bookId: NoteId) => {
    void editorRef.current.persistCurrent();
    const first = items.find((item) => item.kind === 'note' && item.parentId === bookId);
    setSection('library');
    setActiveBookId(bookId);
    setActiveId(first?.id ?? null);
  };

  const backToShelves = () => {
    void editorRef.current.persistCurrent();
    setActiveBookId(null);
    setActiveId(null);
  };

  const openCitedNote = (noteId: NoteId) => {
    const note = items.find((item) => item.id === noteId && item.kind === 'note');
    if (!note?.parentId) {
      return;
    }
    void editorRef.current.persistCurrent();
    setSection('library');
    setActiveBookId(note.parentId);
    setActiveId(note.id);
  };

  const switchSection = (next: Section) => {
    if (next === section) {
      return;
    }
    void editorRef.current.persistCurrent();
    setSection(next);
    if (next === 'snippets') {
      setActiveId(snippets[0]?.id ?? null);
    } else if (activeBookId) {
      const first = notes.find((item) => item.parentId === activeBookId);
      setActiveId(first?.id ?? null);
    } else {
      setActiveId(null);
    }
  };

  const onCreateNote = async () => {
    if (!activeBookId) {
      return;
    }
    void editorRef.current.persistCurrent();
    const note = await service.create({ kind: 'note', parentId: activeBookId });
    await refresh();
    setActiveId(note.id);
  };

  const onCreateSnippet = async () => {
    void editorRef.current.persistCurrent();
    const snippet = await service.create({
      kind: 'snippet',
      title: '无标题随记',
      parentId: null,
    });
    await refresh();
    setSection('snippets');
    setActiveId(snippet.id);
  };

  const onCreateShelf = async () => {
    const shelf = await service.create({ kind: 'shelf', title: '新书架' });
    await refresh();
    const name = await renameWithPrompt(shelf.title, '书架名称');
    if (name) {
      await service.update(shelf.id, { title: name });
      await refresh();
    }
  };

  const onCreateBook = async (shelfId: NoteId) => {
    const book = await service.create({ kind: 'book', title: '新书', parentId: shelfId });
    await refresh();
    const name = await renameWithPrompt(book.title, '书名');
    if (name) {
      await service.update(book.id, { title: name });
      await refresh();
    }
  };

  const onRename = async (id: NoteId, current: string, label: string) => {
    const name = await renameWithPrompt(current, label);
    if (!name) {
      return;
    }
    await service.update(id, { title: name });
    await refresh();
  };

  const onRemove = async (id: NoteId) => {
    if (id === activeId) {
      editorRef.current.cancelPendingSave();
    } else {
      void editorRef.current.persistCurrent();
    }
    await service.remove(id);
    const list = await refresh();
    if (activeBookId === id) {
      setActiveBookId(null);
      setActiveId(null);
      return;
    }
    if (section === 'snippets') {
      setActiveId(list.find((item) => item.kind === 'snippet')?.id ?? null);
    } else if (activeBookId) {
      setActiveId(
        list.find((item) => item.kind === 'note' && item.parentId === activeBookId)?.id ?? null,
      );
    }
  };

  const openInsertPicker = () => {
    setInsertPickerOpen(true);
  };

  const closeInsertPicker = () => {
    setInsertPickerOpen(false);
  };

  return {
    service,
    items,
    section,
    activeBookId,
    activeId,
    setActiveId,
    ready,
    insertPickerOpen,
    inBook,
    workspace,
    headingMode,
    shelves,
    snippets,
    books,
    notes,
    sidebarItems,
    activeBook,
    refresh,
    selectItem,
    openBook,
    backToShelves,
    openCitedNote,
    switchSection,
    onCreateNote,
    onCreateSnippet,
    onCreateShelf,
    onCreateBook,
    onRename,
    onRemove,
    openInsertPicker,
    closeInsertPicker,
  };
}
