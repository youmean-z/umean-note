import { useCallback, useEffect, useMemo, useState } from 'react';
import { sortByOrder, type Note, type NoteId, type NoteService } from '@umean-note/shared';
import { getMobileNoteService } from '../noteService';

export type MobileScreen = 'shelves' | 'books' | 'notes' | 'editor' | 'snippets';
export type HeadingMode = 'document' | 'chunk';

export function useMobileLibrary() {
  const [service, setService] = useState<NoteService | null>(null);
  const [items, setItems] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<MobileScreen>('shelves');
  const [activeShelfId, setActiveShelfId] = useState<NoteId | null>(null);
  const [activeBookId, setActiveBookId] = useState<NoteId | null>(null);
  const [activeId, setActiveId] = useState<NoteId | null>(null);
  const [returnScreen, setReturnScreen] = useState<'notes' | 'snippets'>('notes');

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

  const shelfBooks = useMemo(() => {
    const list = books.filter((item) => item.parentId === activeShelfId);
    return sortByOrder(list, activeShelf?.childOrder ?? []);
  }, [books, activeShelfId, activeShelf?.childOrder]);

  const bookNotes = useMemo(() => {
    const list = notes.filter((item) => item.parentId === activeBookId);
    return sortByOrder(list, activeBook?.childOrder ?? []);
  }, [notes, activeBookId, activeBook?.childOrder]);

  const headingMode: HeadingMode = activeNote?.kind === 'snippet' ? 'chunk' : 'document';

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

  const openShelf = (shelfId: NoteId) => {
    setActiveShelfId(shelfId);
    setActiveBookId(null);
    setActiveId(null);
    setScreen('books');
  };

  const openBook = (bookId: NoteId) => {
    const book = items.find((item) => item.id === bookId && item.kind === 'book');
    if (book?.parentId) {
      setActiveShelfId(book.parentId);
    }
    setActiveBookId(bookId);
    setActiveId(null);
    setScreen('notes');
  };

  const openNote = (noteId: NoteId) => {
    const note = items.find((item) => item.id === noteId);
    if (!note) {
      return;
    }
    if (note.kind === 'snippet') {
      setReturnScreen('snippets');
      setActiveId(noteId);
      setScreen('editor');
      return;
    }
    if (note.kind === 'note') {
      if (note.parentId) {
        setActiveBookId(note.parentId);
        const book = items.find((item) => item.id === note.parentId);
        if (book?.parentId) {
          setActiveShelfId(book.parentId);
        }
      }
      setReturnScreen('notes');
      setActiveId(noteId);
      setScreen('editor');
    }
  };

  const openSnippets = () => {
    setActiveId(null);
    setScreen('snippets');
  };

  const backFromEditor = async () => {
    if (service && activeId) {
      // persist handled by editor before calling back
    }
    setActiveId(null);
    setScreen(returnScreen);
    await refresh();
  };

  const backFromNotes = () => {
    setActiveBookId(null);
    setActiveId(null);
    setScreen('books');
  };

  const backFromBooks = () => {
    setActiveShelfId(null);
    setActiveBookId(null);
    setScreen('shelves');
  };

  const backFromSnippets = () => {
    setActiveId(null);
    setScreen('shelves');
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

  const createNote = async (bookId: NoteId) => {
    if (!service) {
      return null;
    }
    const note = await service.create({ kind: 'note', parentId: bookId });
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
    await service.remove(id);
    const list = await refresh();
    if (activeId === id) {
      setActiveId(null);
      setScreen(returnScreen === 'snippets' ? 'snippets' : activeBookId ? 'notes' : 'shelves');
    }
    if (activeBookId === id) {
      setActiveBookId(null);
      setScreen('books');
    }
    if (activeShelfId === id) {
      setActiveShelfId(null);
      setScreen('shelves');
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

  return {
    service,
    ready,
    screen,
    setScreen,
    items,
    shelves,
    shelfBooks,
    bookNotes,
    snippets,
    activeShelfId,
    activeBookId,
    activeId,
    activeShelf,
    activeBook,
    activeNote,
    headingMode,
    refresh,
    openShelf,
    openBook,
    openNote,
    openSnippets,
    backFromEditor,
    backFromNotes,
    backFromBooks,
    backFromSnippets,
    createShelf,
    createBook,
    createNote,
    createSnippet,
    rename,
    remove,
    moveShelf,
    moveBook,
    moveNote,
    insertSnippetIntoActiveNote,
  };
}
