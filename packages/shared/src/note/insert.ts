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

/** Approximate ProseMirror nodeSize for TipTap JSON. */
function pmNodeSize(node: JSONContent): number {
  if (node.type === 'text') {
    return typeof node.text === 'string' ? node.text.length : 0;
  }
  if (
    node.type === 'hardBreak' ||
    node.type === 'horizontalRule' ||
    node.type === 'image'
  ) {
    return 1;
  }
  const children = node.content;
  if (!children || children.length === 0) {
    return 2;
  }
  let inner = 0;
  for (const child of children) {
    inner += pmNodeSize(child);
  }
  return inner + 2;
}

/**
 * Locate the top-level block that contains a ProseMirror document position.
 * Returns whether that block is an empty paragraph/heading.
 */
export function locateTopLevelBlock(
  blocks: JSONContent[],
  caretPos: number,
): { index: number; empty: boolean } {
  if (blocks.length === 0) {
    return { index: 0, empty: true };
  }
  const pos = Math.max(0, caretPos);
  let offset = 0;
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i]!;
    const size = pmNodeSize(block);
    if (pos < offset + size) {
      return { index: i, empty: isBlankBlock(block) };
    }
    offset += size;
  }
  const last = blocks.length - 1;
  return { index: last, empty: isBlankBlock(blocks[last]!) };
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

/**
 * Insert snippet relative to caret:
 * - empty paragraph/heading (or empty doc) → replace / insert at that block
 * - otherwise → insert after the current top-level block
 */
export function insertSnippetContentAtCaret(
  article: NoteContent,
  caretPos: number,
  snippet: NoteContent,
): NoteContent {
  const inserted = prepareSnippetBlocks(snippet);
  if (inserted.length === 0) {
    return article;
  }
  const content = [...(article.content ?? [])];
  if (content.length === 0) {
    return { type: 'doc', content: inserted };
  }
  const { index, empty } = locateTopLevelBlock(content, caretPos);
  if (empty) {
    content.splice(index, 1, ...inserted);
  } else {
    content.splice(index + 1, 0, ...inserted);
  }
  return { type: 'doc', content };
}
