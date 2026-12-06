import type { NoteId } from '../types/note.js';

/** Sort items by an id order list; unknown ids keep relative order at the end. */
export function sortByOrder<T extends { id: NoteId }>(items: T[], orderIds: NoteId[]): T[] {
  const rank = new Map(orderIds.map((id, index) => [id, index]));
  return [...items].sort((a, b) => {
    const aRank = rank.get(a.id);
    const bRank = rank.get(b.id);
    if (aRank === undefined && bRank === undefined) {
      return 0;
    }
    if (aRank === undefined) {
      return 1;
    }
    if (bRank === undefined) {
      return -1;
    }
    return aRank - bRank;
  });
}

/** Move `id` to `toIndex` within a copy of `order`. */
export function moveId(order: NoteId[], id: NoteId, toIndex: number): NoteId[] {
  const from = order.indexOf(id);
  if (from < 0) {
    return [...order];
  }
  const next = [...order];
  next.splice(from, 1);
  const clamped = Math.max(0, Math.min(toIndex, next.length));
  next.splice(clamped, 0, id);
  return next;
}

/** Append id if missing. */
export function appendId(order: NoteId[], id: NoteId): NoteId[] {
  if (order.includes(id)) {
    return order;
  }
  return [...order, id];
}

/** Remove id if present. */
export function removeId(order: NoteId[], id: NoteId): NoteId[] {
  return order.filter((item) => item !== id);
}
