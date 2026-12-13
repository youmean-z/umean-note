import type { Note } from '../types/note.js';
import { sha256Utf8 } from './sha256.js';

/** JSON.stringify with object keys sorted. Matches the sync server. */
export function canonicalJSON(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('non-finite number');
    }
    return JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJSON(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJSON(record[key])}`).join(',')}}`;
  }
  throw new Error('unsupported canonical value');
}

export type HashableNote = Pick<
  Note,
  'kind' | 'parentId' | 'title' | 'content' | 'tags' | 'citedIn' | 'childOrder' | 'deletedAt'
>;

/** Content identity used to tell a retry from a real conflict. */
export function noteContentHash(note: HashableNote): string {
  return sha256Utf8(
    canonicalJSON({
      childOrder: note.childOrder,
      citedIn: note.citedIn,
      content: note.content,
      deletedAt: note.deletedAt,
      kind: note.kind,
      parentId: note.parentId,
      tags: note.tags,
      title: note.title,
    }),
  );
}
