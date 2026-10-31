import type {
  CreateNoteInput,
  Note,
  NoteContent,
  NoteId,
  NoteKind,
  UpdateNoteInput,
} from '../types/note.js';
import type { NoteRepository } from '../storage/types.js';
import { titleFromContent } from './title.js';
import { appendSnippetContent } from './insert.js';

const WELCOME_CONTENT: NoteContent = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 1 },
      content: [{ type: 'text', text: '欢迎使用 umean-note' }],
    },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: '笔记按书架 → 书 → 文章组织。在文章里输入 / 可插入随记。',
        },
      ],
    },
  ],
};

/** Thin domain service over NoteRepository — keep UI free of storage details. */
export class NoteService {
  private seedTask: Promise<Note[]> | null = null;

  constructor(private readonly repo: NoteRepository) {}

  list(): Promise<Note[]> {
    return this.repo.list();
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

  create(input?: CreateNoteInput): Promise<Note> {
    return this.repo.create(input);
  }

  update(id: NoteId, patch: UpdateNoteInput): Promise<Note> {
    return this.repo.update(id, patch);
  }

  saveContent(id: NoteId, content: NoteContent, title?: string): Promise<Note> {
    return this.repo.update(id, {
      content,
      title: title ?? titleFromContent(content),
    });
  }

  async remove(id: NoteId): Promise<void> {
    const all = await this.repo.list();
    const target = all.find((item) => item.id === id);
    if (!target) {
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

    for (const deleteId of toDelete) {
      await this.repo.remove(deleteId);
    }
  }

  async listDirty(): Promise<Note[]> {
    return this.repo.listDirty();
  }

  async markClean(ids: NoteId[]): Promise<void> {
    return this.repo.markClean(ids);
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

  private async runSeedIfEmpty(): Promise<Note[]> {
    const existing = await this.repo.list();
    if (existing.length > 0) {
      return existing;
    }
    const shelf = await this.repo.create({ kind: 'shelf', title: '未分类' });
    const book = await this.repo.create({
      kind: 'book',
      title: '欢迎',
      parentId: shelf.id,
    });
    await this.repo.create({
      kind: 'note',
      parentId: book.id,
      title: '欢迎使用 umean-note',
      content: WELCOME_CONTENT,
    });
    return this.repo.list();
  }
}
