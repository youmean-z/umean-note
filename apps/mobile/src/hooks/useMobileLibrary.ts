import { useCallback, useEffect, useMemo, useState } from 'react';
import { sortByOrder, type Note, type NoteId, type NoteService, type TagCount } from '@umean-note/shared';
import { getMobileNoteService } from '../noteService';

export type MobileTab = 'random' | 'shelf';
export type HeadingMode = 'document' | 'chunk';

function latestNoteInBook(notes: Note[], bookId: NoteId): Note | null {
  const list = notes.filter((item) => item.kind === 'note' && item.parentId === bookId);
  if (list.length === 0) {
    return null;
  }
  return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
}

export function useMobileLibrary() {
  const [service, setService] = useState<NoteService | null>(null);
  const [items, setItems] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<MobileTab>('random');
  const [overlay, setOverlay] = useState<'editor' | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeShelfId, setActiveShelfId] = useState<NoteId | null>(null);
  const [activeBookId, setActiveBookId] = useState<NoteId | null>(null);
  const [activeId, setActiveId] = useState<NoteId | null>(null);
  const [returnTab, setReturnTab] = useState<MobileTab>('shelf');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [tagMatchIds, setTagMatchIds] = useState<Set<NoteId> | null>(null);
  const [tagCounts, setTagCounts] = useState<TagCount[]>([]);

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

  const activeShelf = items.find((item) => item.id === activeShelfId) ?? null;
  const activeBook = items.find((item) => item.id === activeBookId) ?? null;
  const activeNote = items.find((item) => item.id === activeId) ?? null;

  const bookNotes = useMemo(() => {
    const list = notes.filter((item) => item.parentId === activeBookId);
    const ordered = sortByOrder(list, activeBook?.childOrder ?? []);
    if (!tagMatchIds) {
      return ordered;
    }
    return ordered.filter((item) => tagMatchIds.has(item.id));
  }, [notes, activeBookId, activeBook?.childOrder, tagMatchIds]);
  const visibleSnippets = useMemo(() => {
    if (!tagMatchIds) {
      return snippets;
    }
    return snippets.filter((item) => tagMatchIds.has(item.id));
  }, [snippets, tagMatchIds]);

  const headingMode: HeadingMode = activeNote?.kind === 'snippet' ? 'chunk' : 'document';
  const canUseArticleDrawer = activeNote?.kind === 'note' && activeBookId != null;

  const refresh = useCallback(async (svc?: NoteService) => {
    const client = svc ?? service;
    if (!client) {
      return [];
    }
    const list = await client.list();
    setItems(list);
    return list;
  }, [service]);

  useEffect(() => {
    if (!service) {
      return;
    }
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
    if (!service || !tagFilter) {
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
    if (!service) {
      return;
    }
    await service.update(id, { tags });
    await refresh();
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const svc = await getMobileNoteService();
      if (cancelled) {
        return;
      }
      setService(svc);
      await svc.seedIfEmpty();
      if (cancelled) {
        return;
      }
      await refresh(svc);
      if (!cancelled) {
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const openSnippet = (noteId: NoteId) => {
    // Allow opening a just-created id before React state has flushed.
    setReturnTab('random');
    setActiveBookId(null);
    setActiveShelfId(null);
    setActiveId(noteId);
    setDrawerOpen(false);
    setOverlay('editor');
  };

  const openBookForEdit = async (bookId: NoteId) => {
    if (!service) {
      return;
    }
    const book = items.find((item) => item.id === bookId && item.kind === 'book');
    if (!book) {
      return;
    }
    if (book.parentId) {
      setActiveShelfId(book.parentId);
    }
    setActiveBookId(bookId);

    let target = latestNoteInBook(items, bookId);
    if (!target) {
      target = await service.create({ kind: 'note', parentId: bookId });
      await refresh();
    }

    setReturnTab('shelf');
    setActiveId(target.id);
    setDrawerOpen(false);
    setOverlay('editor');
  };

  const openNoteInBook = (noteId: NoteId) => {
    const note = items.find((item) => item.id === noteId && item.kind === 'note');
    if (!note) {
      return;
    }
    if (note.parentId) {
      setActiveBookId(note.parentId);
      const book = items.find((item) => item.id === note.parentId);
      if (book?.parentId) {
        setActiveShelfId(book.parentId);
      }
    }
    setActiveId(noteId);
    setDrawerOpen(false);
  };

  const backFromEditor = async () => {
    setActiveId(null);
    setDrawerOpen(false);
    setOverlay(null);
    setTab(returnTab);
    if (returnTab === 'random') {
      setActiveBookId(null);
      setActiveShelfId(null);
    }
    await refresh();
  };

  const createShelf = async () => {
    if (!service) {
      return null;
    }
    const shelf = await service.create({ kind: 'shelf', title: '新书架' });
    await refresh();
    return shelf;
  };

  const createBook = async (shelfId: NoteId) => {
    if (!service) {
      return null;
    }
    const book = await service.create({ kind: 'book', title: '新书', parentId: shelfId });
    await refresh();
    return book;
  };

  const createNote = async (bookId?: NoteId) => {
    if (!service) {
      return null;
    }
    const parentId = bookId ?? activeBookId;
    if (parentId == null) {
      return null;
    }
    const note = await service.create({ kind: 'note', parentId });
    await refresh();
    return note;
  };

  const createSnippet = async () => {
    if (!service) {
      return null;
    }
    const snippet = await service.create({
      kind: 'snippet',
      title: '无标题随记',
      parentId: null,
    });
    await refresh();
    return snippet;
  };

  const rename = async (id: NoteId, title: string) => {
    if (!service) {
      return;
    }
    await service.update(id, { title });
    await refresh();
  };

  const remove = async (id: NoteId) => {
    if (!service) {
      return;
    }
    const removing = items.find((item) => item.id === id) ?? null;
    const bookIdForNote =
      removing?.kind === 'note' ? removing.parentId : null;
    await service.remove(id);
    const list = await refresh();
    if (activeBookId === id) {
      setActiveBookId(null);
      setActiveId(null);
      setDrawerOpen(false);
      setOverlay(null);
      return list;
    }
    if (activeId === id) {
      if (bookIdForNote != null) {
        const book = list.find((item) => item.id === bookIdForNote);
        const ordered = sortByOrder(
          list.filter(
            (item) => item.kind === 'note' && item.parentId === bookIdForNote,
          ),
          book?.childOrder ?? [],
        );
        const next = ordered[0] ?? null;
        if (next) {
          setActiveBookId(bookIdForNote);
          setActiveId(next.id);
          return list;
        }
      }
      setActiveId(null);
      setDrawerOpen(false);
      setOverlay(null);
      setTab(returnTab);
    }
    if (activeShelfId === id) {
      setActiveShelfId(null);
    }
    return list;
  };

  const moveShelf = async (id: NoteId, delta: -1 | 1) => {
    if (!service) {
      return;
    }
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

  const moveBook = async (shelfId: NoteId, id: NoteId, delta: -1 | 1) => {
    if (!service) {
      return;
    }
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

  const moveNote = async (bookId: NoteId, id: NoteId, delta: -1 | 1) => {
    if (!service) {
      return;
    }
    const book = items.find((item) => item.id === bookId && item.kind === 'book');
    if (!book) {
      return;
    }
    const ordered = sortByOrder(
      notes.filter((item) => item.parentId === bookId),
      book.childOrder,
    );
    const index = ordered.findIndex((item) => item.id === id);
    if (index < 0) {
      return;
    }
    const toIndex = index + delta;
    if (toIndex < 0 || toIndex >= ordered.length) {
      return;
    }
    await service.moveChild(bookId, id, toIndex);
    await refresh();
  };

  const insertSnippetIntoActiveNote = async (snippetId: NoteId) => {
    if (!service || !activeId || activeNote?.kind !== 'note') {
      return null;
    }
    const updated = await service.insertSnippetIntoNote(snippetId, activeId);
    await refresh();
    return updated;
  };

  const createNoteAndOpen = async () => {
    if (activeBookId == null) {
      return;
    }
    const note = await createNote(activeBookId);
    if (note) {
      setActiveId(note.id);
      setDrawerOpen(false);
    }
  };

  return {
    service,
    ready,
    tab,
    setTab,
    overlay,
    drawerOpen,
    setDrawerOpen,
    items,
    shelves,
    books,
    notes,
    bookNotes,
    snippets,
    visibleSnippets,
    tagFilter,
    tagCounts,
    toggleTagFilter,
    setNoteTags,
    activeShelfId,
    activeBookId,
    activeId,
    activeShelf,
    activeBook,
    activeNote,
    headingMode,
    canUseArticleDrawer,
    refresh,
    openSnippet,
    openBookForEdit,
    openNoteInBook,
    backFromEditor,
    createShelf,
    createBook,
    createNote,
    createNoteAndOpen,
    createSnippet,
    rename,
    remove,
    moveShelf,
    moveBook,
    moveNote,
    insertSnippetIntoActiveNote,
    setActiveId,
  };
}
