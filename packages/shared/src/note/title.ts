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

const CONFLICT_SUFFIX = '（冲突）';

/** List title that survives a later save from the same content node. */
export function conflictLabel(title: string): string {
  const trimmed = title.trim();
  if (trimmed.endsWith(CONFLICT_SUFFIX)) {
    return trimmed;
  }
  return `${trimmed}${CONFLICT_SUFFIX}`;
}

/** Writes the conflict suffix into the heading, or the first paragraph when there is none. */
export function contentWithConflictLabel(content: NoteContent): NoteContent {
  const marked = conflictLabel(titleFromContent(content));
  const blocks = [...(content.content ?? [])];
  const headingIndex = blocks.findIndex((node) => node.type === 'heading');
  const paragraphIndex = blocks.findIndex((node) => node.type === 'paragraph');
  const target = headingIndex >= 0 ? headingIndex : paragraphIndex;
  const textNode = { type: 'text', text: marked };
  if (target < 0) {
    return {
      ...content,
      content: [{ type: 'paragraph', content: [textNode] }, ...blocks],
    };
  }
  const node = blocks[target]!;
  blocks[target] = { ...node, content: marked ? [textNode] : [] };
  return { ...content, content: blocks };
}
