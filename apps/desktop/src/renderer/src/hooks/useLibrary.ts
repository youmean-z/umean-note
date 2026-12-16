import { useCallback, useEffect, useMemo, useState, type MutableRefObject } from 'react';
import { sortByOrder, type Note, type NoteId, type TagCount } from '@umean-note/shared';
import { createNoteService } from '../lib/noteService';
import { renameWithPrompt } from '../lib/prompt';
import type { EditorBridge, HeadingMode, Section } from '../types';

function latestNoteId(notes: Note[]): NoteId | null {
  if (notes.length === 0) {
    return null;
  }
  return [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.id ?? null;
}

export function useLibrary(editorRef: MutableRefObject<EditorBridge>) {
  const service = useMemo(() => createNoteService(), []);
  const [items, setItems] = useState<Note[]>([]);
  const [section, setSection] = useState<Section>('library');
  const [activeBookId, setActiveBookId] = useState<NoteId | null>(null);
  const [activeId, setActiveId] = useState<NoteId | null>(null);
  const [ready, setReady] = useState(false);
  const [insertPickerOpen, setInsertPickerOpen] = useState(false);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [tagMatchIds, setTagMatchIds] = useState<Set<NoteId> | null>(null);
  const [tagCounts, setTagCounts] = useState<TagCount[]>([]);

  const inBook = section === 'library' && activeBookId !== null;
  const workspace = section === 'snippets' || inBook;
  const headingMode: HeadingMode = section === 'snippets' ? 'chunk' : 'document';

  const libraryRoot = useMemo(
    () => items.find((item) => item.kind === 'library') ?? null,
    [items],
  );
  const shelves = useMemo(() => {
    const list = items.filter((item) => item.kind === 'shelf');
    return sortByOrder(list, libraryRoot?.childOrder ?? []);
  }, [items, libraryRoot?.childOrder]);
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
  const activeBook = items.find((item) => item.id === activeBookId) ?? null;
  const bookNotes = useMemo(() => {
    const list = notes.filter((item) => item.parentId === activeBookId);
    return sortByOrder(list, activeBook?.childOrder ?? []);
  }, [notes, activeBookId, activeBook?.childOrder]);
  const sidebarItems = section === 'snippets' ? snippets : bookNotes;
  const visibleSidebarItems = useMemo(() => {
    if (!tagMatchIds) {
      return sidebarItems;
    }
    return sidebarItems.filter((item) => tagMatchIds.has(item.id));
  }, [sidebarItems, tagMatchIds]);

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

  useEffect(() => {
    setTagFilter(null);
  }, [section, activeBookId]);

  useEffect(() => {
    let cancelled = false;
    void service.tagCounts().then((counts) => {
      if (!cancelled) {
        setTagCounts(counts);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [items, service]);

  useEffect(() => {
    if (!tagFilter) {
      setTagMatchIds(null);
      return;
    }
    let cancelled = false;
    void service.listByTag(tagFilter).then((matched) => {
      if (!cancelled) {
        setTagMatchIds(new Set(matched.map((note) => note.id)));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [tagFilter, items, service]);

  const toggleTagFilter = (tag: string) => {
    setTagFilter((current) => (current === tag ? null : tag));
  };

  const setNoteTags = async (id: NoteId, tags: string[]) => {
    await service.update(id, { tags });
    await refresh();
  };

  const selectItem = (id: NoteId) => {
    if (id === activeId) {
      return;
    }
    void editorRef.current.persistCurrent();
    setActiveId(id);
  };

  const openBook = (bookId: NoteId) => {
    void editorRef.current.persistCurrent();
    const book = items.find((item) => item.id === bookId && item.kind === 'book');
    const ordered = sortByOrder(
      items.filter((item) => item.kind === 'note' && item.parentId === bookId),
      book?.childOrder ?? [],
    );
    setSection('library');
    setActiveBookId(bookId);
    setActiveId(latestNoteId(ordered));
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
      setActiveId(latestNoteId(bookNotes));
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
      const book = list.find((item) => item.id === activeBookId);
      const ordered = sortByOrder(
        list.filter((item) => item.kind === 'note' && item.parentId === activeBookId),
        book?.childOrder ?? [],
      );
      setActiveId(ordered[0]?.id ?? null);
    }
  };

  const onMoveShelf = async (id: NoteId, delta: -1 | 1) => {
    const index = shelves.findIndex((item) => item.id === id);
    if (index < 0) {
      return;
    }
    const toIndex = index + delta;
    if (toIndex < 0 || toIndex >= shelves.length) {
      return;
    }
    await service.moveShelf(id, toIndex);
    await refresh();
  };

  const onMoveBook = async (shelfId: NoteId, id: NoteId, delta: -1 | 1) => {
    const shelf = items.find((item) => item.id === shelfId && item.kind === 'shelf');
    if (!shelf) {
      return;
    }
    const ordered = sortByOrder(
      books.filter((item) => item.parentId === shelfId),
      shelf.childOrder,
    );
    const index = ordered.findIndex((item) => item.id === id);
    if (index < 0) {
      return;
    }
    const toIndex = index + delta;
    if (toIndex < 0 || toIndex >= ordered.length) {
      return;
    }
    await service.moveChild(shelfId, id, toIndex);
    await refresh();
  };

  const onMoveNote = async (id: NoteId, delta: -1 | 1) => {
    if (!activeBookId) {
      return;
    }
    const index = bookNotes.findIndex((item) => item.id === id);
    if (index < 0) {
      return;
    }
    const toIndex = index + delta;
    if (toIndex < 0 || toIndex >= bookNotes.length) {
      return;
    }
    await service.moveChild(activeBookId, id, toIndex);
    await refresh();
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
    sidebarItems: visibleSidebarItems,
    tagFilter,
    tagCounts,
    toggleTagFilter,
    setNoteTags,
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
    onMoveShelf,
    onMoveBook,
    onMoveNote,
    openInsertPicker,
    closeInsertPicker,
  };
}
