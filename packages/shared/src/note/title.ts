import type { JSONContent } from '@tiptap/core';
import type { NoteContent } from '../types/note.js';

export const UNTITLED_NOTE_TITLE = '无标题笔记';

function nodeText(node: JSONContent): string {
  if (typeof node.text === 'string') {
    return node.text;
  }
  if (!Array.isArray(node.content)) {
    return '';
  }
  return node.content.map(nodeText).join('');
}

/** Sidebar / list title from the first heading, or first paragraph (随记). */
export function titleFromContent(content: NoteContent): string {
  const heading = content.content?.find((node) => node.type === 'heading');
  const paragraph = content.content?.find((node) => node.type === 'paragraph');
  const source = heading ?? paragraph;
  const title = source ? nodeText(source).replace(/\s+/g, ' ').trim() : '';
  return title || UNTITLED_NOTE_TITLE;
}
