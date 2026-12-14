/** One label and how many live notes use it. */
export type TagCount = {
  tag: string;
  count: number;
};

/** Trim, drop blanks, and drop duplicates while keeping the first spelling and order. */
export function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim();
    if (!tag || seen.has(tag)) {
      continue;
    }
    seen.add(tag);
    out.push(tag);
  }
  return out;
}

/** Replace or remove one exact tag, then normalize. */
export function tagsAfterRename(tags: readonly string[], from: string, to: string): string[] {
  const source = from.trim();
  const target = to.trim();
  if (!source || source === target) {
    return normalizeTags(tags);
  }
  const next: string[] = [];
  for (const tag of tags) {
    if (tag !== source) {
      next.push(tag);
      continue;
    }
    if (target) {
      next.push(target);
    }
  }
  return normalizeTags(next);
}

/** Existing labels whose name contains the query. Empty query returns every label. */
export function suggestTags(counts: readonly TagCount[], query: string): string[] {
  const q = query.trim();
  const names = counts.map((item) => item.tag);
  if (!q) {
    return names;
  }
  return names.filter((tag) => tag.includes(q));
}
