import type { JSONContent } from '@tiptap/core';

function mapNode(node: JSONContent, mapFn: (src: string) => string): JSONContent {
  let next: JSONContent = node;

  if (node.type === 'image' && typeof node.attrs?.src === 'string') {
    const mapped = mapFn(node.attrs.src);
    if (mapped !== node.attrs.src) {
      next = {
        ...node,
        attrs: {
          ...node.attrs,
          src: mapped,
        },
      };
    }
  }

  if (!Array.isArray(node.content) || node.content.length === 0) {
    return next;
  }

  let changed = next !== node;
  const content = node.content.map((child) => {
    const mappedChild = mapNode(child, mapFn);
    if (mappedChild !== child) {
      changed = true;
    }
    return mappedChild;
  });

  if (!changed) {
    return next;
  }

  return {
    ...next,
    content,
  };
}

/** Deep-clone TipTap JSON while rewriting every `image` node's `src`. */
export function mapImageSrcs(
  doc: JSONContent,
  mapFn: (src: string) => string,
): JSONContent {
  return mapNode(doc, mapFn);
}

/** Collect all image `src` strings in document order. */
export function collectImageSrcs(doc: JSONContent): string[] {
  const out: string[] = [];
  const walk = (node: JSONContent) => {
    if (node.type === 'image' && typeof node.attrs?.src === 'string') {
      out.push(node.attrs.src);
    }
    for (const child of node.content ?? []) {
      walk(child);
    }
  };
  walk(doc);
  return out;
}
