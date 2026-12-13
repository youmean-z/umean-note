import { emptyDoc, type Note, type NoteContent, type NoteId, type NoteKind } from '../types/note.js';

export type NoteRow = {
  id: number;
  kind: string;
  parent_id: number | null;
  title: string;
  content: string;
  tags: string;
  cited_in: string;
  child_order: string;
  created_at: string;
  updated_at: string;
  version: number;
  dirty: number;
  acked_version: number;
  deleted_at: string | null;
};

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isNoteKind(value: string): value is NoteKind {
  return (
    value === 'library' ||
    value === 'shelf' ||
    value === 'book' ||
    value === 'note' ||
    value === 'snippet'
  );
}

function parseIdList(raw: string | undefined): NoteId[] {
  if (!raw) {
    return [];
  }
  const parsed = parseJson<unknown>(raw, []);
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed.filter((item): item is number => typeof item === 'number' && Number.isFinite(item));
}

export function noteFromRow(row: NoteRow): Note {
  const content = parseJson<NoteContent>(row.content, emptyDoc);
  return {
    id: row.id,
    kind: isNoteKind(row.kind) ? row.kind : 'note',
    parentId: row.parent_id,
    title: row.title,
    content,
    tags: parseJson<string[]>(row.tags, []),
    citedIn: parseJson<NoteId[]>(row.cited_in, []),
    childOrder: parseIdList(row.child_order),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    version: row.version,
    ackedVersion: row.acked_version ?? 0,
    dirty: row.dirty !== 0,
    deletedAt: row.deleted_at,
  };
}

export function noteToRowValues(note: Note): SqlInsertValues {
  return {
    id: note.id,
    kind: note.kind,
    parent_id: note.parentId,
    title: note.title,
    content: JSON.stringify(note.content),
    tags: JSON.stringify(note.tags),
    cited_in: JSON.stringify(note.citedIn),
    child_order: JSON.stringify(note.childOrder),
    created_at: note.createdAt,
    updated_at: note.updatedAt,
    version: note.version,
    dirty: note.dirty ? 1 : 0,
    acked_version: note.ackedVersion ?? 0,
    deleted_at: note.deletedAt,
  };
}

export type SqlInsertValues = {
  id: number;
  kind: string;
  parent_id: number | null;
  title: string;
  content: string;
  tags: string;
  cited_in: string;
  child_order: string;
  created_at: string;
  updated_at: string;
  version: number;
  dirty: number;
  acked_version: number;
  deleted_at: string | null;
};
