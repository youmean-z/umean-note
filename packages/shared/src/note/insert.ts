import type { JSONContent } from '@tiptap/core';
import type { NoteContent } from '../types/note.js';

function nodeText(node: JSONContent): string {
  if (typeof node.text === 'string') {
    return node.text;
  }
  if (!Array.isArray(node.content)) {
    return '';
  }
  return node.content.map(nodeText).join('');
}

function isBlankBlock(node: JSONContent): boolean {
  if (node.type !== 'paragraph' && node.type !== 'heading') {
    return false;
  }
  return !nodeText(node).replace(/\s+/g, '').trim();
}

function demoteHeading1(node: JSONContent): JSONContent {
  if (node.type !== 'heading') {
    return node;
  }
  const level = Number(node.attrs?.level) || 1;
  if (level !== 1) {
    return node;
  }
  return {
    ...node,
    attrs: { ...node.attrs, level: 2 },
  };
}

/** Prepare snippet blocks for insertion into an article. H1 becomes H2. */
export function prepareSnippetBlocks(snippet: NoteContent): JSONContent[] {
  return (snippet.content ?? [])
    .map(demoteHeading1)
    .filter((node) => !isBlankBlock(node));
}

/** Append snippet blocks into an article. H1 in the snippet becomes H2. */
export function appendSnippetContent(article: NoteContent, snippet: NoteContent): NoteContent {
  const inserted = prepareSnippetBlocks(snippet);
  if (inserted.length === 0) {
    return article;
  }
  return {
    type: 'doc',
    content: [...(article.content ?? []), ...inserted],
  };
}
