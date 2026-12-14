import {
  LIBRARY_NOTE_ID,
  emptyDoc,
  type CreateNoteInput,
  type Note,
  type NoteContent,
  type NoteId,
  type NoteKind,
  type UpdateNoteInput,
} from '../types/note.js';
import type { TagCount } from './tags.js';
import type { NoteRepository } from '../storage/types.js';
import { canonicalJSON } from '../sync/hash.js';
import { UNTITLED_NOTE_TITLE, titleFromContent } from './title.js';
import { appendSnippetContent } from './insert.js';
import { appendId, moveId, removeId, sortByOrder } from './order.js';

/** Thin domain service over NoteRepository — keep UI free of storage details. */
export class NoteService {
  private seedTask: Promise<Note[]> | null = null;

  constructor(private readonly repo: NoteRepository) {}

  list(): Promise<Note[]> {
    return this.repo.list();
  }

  /** Visible library items — excludes the system library root. */
  async listVisible(): Promise<Note[]> {
    const all = await this.repo.list();
    return all.filter((item) => item.kind !== 'library');
  }

  async listByKind(kind: NoteKind): Promise<Note[]> {
    const all = await this.repo.list();
    return all.filter((item) => item.kind === kind);
  }

  async listChildren(parentId: NoteId, kind?: NoteKind): Promise<Note[]> {
    const all = await this.repo.list();
    return all.filter(
      (item) => item.parentId === parentId && (kind === undefined || item.kind === kind),
    );
  }

  get(id: NoteId): Promise<Note | null> {
    return this.repo.get(id);
  }

  async ensureLibrary(): Promise<Note> {
    const all = await this.repo.list();
    const existing = all.find((item) => item.kind === 'library');
    if (existing) {
      return existing;
    }
    const byId = await this.repo.get(LIBRARY_NOTE_ID);
    if (byId?.kind === 'library') {
      return byId;
    }
    const id = byId ? undefined : LIBRARY_NOTE_ID;
    return this.repo.create({
      id,
      kind: 'library',
      title: 'Library',
      parentId: null,
      content: emptyDoc,
      childOrder: [],
    });
  }

  async getShelfOrder(): Promise<NoteId[]> {
    const library = await this.ensureLibrary();
    return [...library.childOrder];
  }

  async create(input?: CreateNoteInput): Promise<Note> {
    if (input?.kind === 'library') {
      throw new Error('library root is managed by ensureLibrary');
    }
    const note = await this.repo.create(input);
    await this.appendToParentOrder(note);
    return note;
  }

  update(id: NoteId, patch: UpdateNoteInput): Promise<Note> {
    return this.repo.update(id, patch);
  }

  listByTag(tag: string): Promise<Note[]> {
    return this.repo.listByTag(tag);
  }

  tagCounts(): Promise<TagCount[]> {
    return this.repo.tagCounts();
  }

  renameTag(from: string, to: string): Promise<number> {
    return this.repo.renameTag(from, to);
  }

  async saveContent(id: NoteId, content: NoteContent, title?: string): Promise<Note> {
    const nextTitle = (title ?? titleFromContent(content)).trim() || UNTITLED_NOTE_TITLE;
    const existing = await this.repo.get(id);
    if (
      existing &&
      existing.title === nextTitle &&
      canonicalJSON(existing.content) === canonicalJSON(content)
    ) {
      return existing;
    }
    return this.repo.update(id, {
      content,
      title: nextTitle,
    });
  }

  async remove(id: NoteId): Promise<void> {
    const all = await this.repo.list();
    const target = all.find((item) => item.id === id);
    if (!target) {
      return;
    }
    if (target.kind === 'library') {
      return;
    }

    const toDelete = new Set<NoteId>([id]);
    if (target.kind === 'shelf') {
      for (const book of all.filter((item) => item.kind === 'book' && item.parentId === id)) {
        toDelete.add(book.id);
        for (const note of all.filter((item) => item.kind === 'note' && item.parentId === book.id)) {
          toDelete.add(note.id);
        }
      }
    } else if (target.kind === 'book') {
      for (const note of all.filter((item) => item.kind === 'note' && item.parentId === id)) {
        toDelete.add(note.id);
      }
    }

    for (const snippet of all.filter((item) => item.kind === 'snippet')) {
      const citedIn = snippet.citedIn.filter((articleId) => !toDelete.has(articleId));
      if (citedIn.length !== snippet.citedIn.length) {
        await this.repo.update(snippet.id, { citedIn });
      }
    }

    await this.stripFromOrders(target, toDelete, all);

    for (const deleteId of toDelete) {
      await this.repo.remove(deleteId);
    }
  }

  /** Replace root shelf order on the library note. */
  async reorderShelf(orderedIds: NoteId[]): Promise<NoteId[]> {
    const library = await this.ensureLibrary();
    const shelves = (await this.repo.list()).filter((item) => item.kind === 'shelf');
    const shelfIds = new Set(shelves.map((item) => item.id));
    const next = orderedIds.filter((id) => shelfIds.has(id));
    for (const shelf of shelves) {
      if (!next.includes(shelf.id)) {
        next.push(shelf.id);
      }
    }
    await this.repo.update(library.id, { childOrder: next });
    return next;
  }

  /** Replace childOrder on a shelf (books) or book (notes). */
  async reorderChildren(parentId: NoteId, orderedIds: NoteId[]): Promise<Note> {
    const parent = await this.repo.get(parentId);
    if (!parent || (parent.kind !== 'shelf' && parent.kind !== 'book')) {
      throw new Error(`Parent not found or cannot hold children: ${parentId}`);
    }
    const childKind = parent.kind === 'shelf' ? 'book' : 'note';
    const children = (await this.repo.list()).filter(
      (item) => item.parentId === parentId && item.kind === childKind,
    );
    const childIds = new Set(children.map((item) => item.id));
    const next = orderedIds.filter((id) => childIds.has(id));
    for (const child of children) {
      if (!next.includes(child.id)) {
        next.push(child.id);
      }
    }
    return this.repo.update(parentId, { childOrder: next });
  }

  async moveShelf(id: NoteId, toIndex: number): Promise<NoteId[]> {
    const order = await this.getShelfOrder();
    const shelves = (await this.repo.list()).filter((item) => item.kind === 'shelf');
    const base = sortByOrder(shelves, order).map((item) => item.id);
    return this.reorderShelf(moveId(base, id, toIndex));
  }

  async moveChild(parentId: NoteId, id: NoteId, toIndex: number): Promise<Note> {
    const parent = await this.repo.get(parentId);
    if (!parent || (parent.kind !== 'shelf' && parent.kind !== 'book')) {
      throw new Error(`Parent not found or cannot hold children: ${parentId}`);
    }
    const childKind = parent.kind === 'shelf' ? 'book' : 'note';
    const children = (await this.repo.list()).filter(
      (item) => item.parentId === parentId && item.kind === childKind,
    );
    const base = sortByOrder(children, parent.childOrder).map((item) => item.id);
    return this.reorderChildren(parentId, moveId(base, id, toIndex));
  }

  async listDirty(): Promise<Note[]> {
    return this.repo.listDirty();
  }

  async markClean(entries: Array<{ id: NoteId; version: number }>): Promise<void> {
    return this.repo.markClean(entries);
  }

  async insertSnippetIntoNote(snippetId: NoteId, noteId: NoteId): Promise<Note> {
    const snippet = await this.repo.get(snippetId);
    const article = await this.repo.get(noteId);
    if (!snippet || snippet.kind !== 'snippet') {
      throw new Error(`Snippet not found: ${snippetId}`);
    }
    if (!article || article.kind !== 'note') {
      throw new Error(`Note not found: ${noteId}`);
    }

    const content = appendSnippetContent(article.content, snippet.content);
    const updated = await this.repo.update(noteId, { content });
    await this.citeSnippet(snippetId, noteId);
    return updated;
  }

  /** Record that a snippet was used in an article (no content change). */
  async citeSnippet(snippetId: NoteId, noteId: NoteId): Promise<void> {
    const snippet = await this.repo.get(snippetId);
    if (!snippet || snippet.kind !== 'snippet') {
      throw new Error(`Snippet not found: ${snippetId}`);
    }
    if (!snippet.citedIn.includes(noteId)) {
      await this.repo.update(snippetId, { citedIn: [...snippet.citedIn, noteId] });
    }
  }

  async seedIfEmpty(): Promise<Note[]> {
    if (!this.seedTask) {
      this.seedTask = this.runSeedIfEmpty();
    }
    return this.seedTask;
  }

  private async appendToParentOrder(note: Note): Promise<void> {
    if (note.kind === 'shelf') {
      const library = await this.ensureLibrary();
      await this.repo.update(library.id, {
        childOrder: appendId(library.childOrder, note.id),
      });
      return;
    }
    if (note.kind === 'book' && note.parentId != null) {
      const parent = await this.repo.get(note.parentId);
      if (parent?.kind === 'shelf') {
        await this.repo.update(parent.id, { childOrder: appendId(parent.childOrder, note.id) });
      }
      return;
    }
    if (note.kind === 'note' && note.parentId != null) {
      const parent = await this.repo.get(note.parentId);
      if (parent?.kind === 'book') {
        await this.repo.update(parent.id, { childOrder: appendId(parent.childOrder, note.id) });
      }
    }
  }

  private async stripFromOrders(
    target: Note,
    toDelete: Set<NoteId>,
    all: Note[],
  ): Promise<void> {
    if (target.kind === 'shelf') {
      const library = all.find((item) => item.kind === 'library');
      if (library) {
        await this.repo.update(library.id, {
          childOrder: removeId(library.childOrder, target.id),
        });
      }
      return;
    }
    if (target.kind === 'book' && target.parentId != null) {
      const parent = all.find((item) => item.id === target.parentId);
      if (parent?.kind === 'shelf' && !toDelete.has(parent.id)) {
        await this.repo.update(parent.id, {
          childOrder: removeId(parent.childOrder, target.id),
        });
      }
      return;
    }
    if (target.kind === 'note' && target.parentId != null) {
      const parent = all.find((item) => item.id === target.parentId);
      if (parent?.kind === 'book' && !toDelete.has(parent.id)) {
        await this.repo.update(parent.id, {
          childOrder: removeId(parent.childOrder, target.id),
        });
      }
    }
  }

  private async runSeedIfEmpty(): Promise<Note[]> {
    // Only ensure the system library root. Do not seed welcome shelf/book/note —
    // that would duplicate across devices before the first sync.
    await this.ensureLibrary();
    return this.repo.list();
  }
}

