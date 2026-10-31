import type { JSONContent } from '@tiptap/core';
import type { Note, NoteContent } from '../types/note.js';

function nodeText(node: JSONContent): string {
  if (typeof node.text === 'string') {
    return node.text;
  }
  if (!Array.isArray(node.content)) {
    return '';
  }
  return node.content.map(nodeText).join('');
}

/** Flatten TipTap JSON to plain text for local search (LIKE-style substring). */
export function plainTextFromContent(content: NoteContent | null | undefined): string {
  if (!content?.content?.length) {
    return '';
  }
  return content.content.map(nodeText).join('\n').replace(/\s+/g, ' ').trim();
}

/** Case-insensitive substring match on title + body (local stand-in for SQL LIKE). */
export function noteMatchesQuery(note: Pick<Note, 'title' | 'content'>, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) {
    return true;
  }
  if (note.title.toLowerCase().includes(q)) {
    return true;
  }
  return plainTextFromContent(note.content).toLowerCase().includes(q);
}

export function filterNotesByQuery<T extends Pick<Note, 'title' | 'content'>>(
  notes: T[],
  query: string,
): T[] {
  const q = query.trim();
  if (!q) {
    return notes;
  }
  return notes.filter((note) => noteMatchesQuery(note, q));
}
