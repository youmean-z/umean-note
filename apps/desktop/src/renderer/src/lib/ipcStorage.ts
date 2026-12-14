import {
  nextId,
  normalizeIdState,
  type CreateNoteInput,
  type IdGeneratorState,
  type IdStateStore,
  type ListNotesOptions,
  type Note,
  type NoteId,
  type NoteRepository,
  type TagCount,
  type UpdateNoteInput,
} from '@umean-note/shared';

function bridge() {
  return window.umeanNote;
}

/** Renderer-side NoteRepository over Electron IPC → main-process SQLite. */
export class IpcNoteRepository implements NoteRepository {
  list(options?: ListNotesOptions): Promise<Note[]> {
    return bridge().notes.list(options);
  }

  get(id: NoteId, options?: { includeDeleted?: boolean }): Promise<Note | null> {
    return bridge().notes.get(id, options);
  }

  create(input: CreateNoteInput = {}): Promise<Note> {
    return bridge().notes.create({
      ...input,
      id: input.id ?? nextId(),
    });
  }

  update(id: NoteId, patch: UpdateNoteInput): Promise<Note> {
    return bridge().notes.update(id, patch);
  }

  remove(id: NoteId): Promise<void> {
    return bridge().notes.remove(id);
  }

  listDirty(): Promise<Note[]> {
    return bridge().notes.listDirty();
  }

  markClean(entries: Array<{ id: NoteId; version: number }>): Promise<void> {
    return bridge().notes.markClean(entries);
  }

  applyRemote(note: Note): Promise<void> {
    return bridge().notes.applyRemote(note);
  }

  listByTag(tag: string): Promise<Note[]> {
    return bridge().notes.listByTag(tag);
  }

  tagCounts(): Promise<TagCount[]> {
    return bridge().notes.tagCounts();
  }

  renameTag(from: string, to: string): Promise<number> {
    return bridge().notes.renameTag(from, to);
  }
}

/** Mirrors id pool in renderer memory and persists via IPC to SQLite kv. */
export class IpcIdStateStore implements IdStateStore {
  private cache: IdGeneratorState;

  constructor(initial: IdGeneratorState) {
    this.cache = normalizeIdState(initial);
  }

  read(): IdGeneratorState {
    return {
      active: this.cache.active,
      reserve: [...this.cache.reserve],
      lastTimestamp: this.cache.lastTimestamp,
      lastSequence: this.cache.lastSequence,
      pendingRetire: [...this.cache.pendingRetire],
    };
  }

  write(state: IdGeneratorState): void {
    this.cache = normalizeIdState(state);
    void bridge().idState.write(this.read());
  }
}
