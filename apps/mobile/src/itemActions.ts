import type { Note } from '@umean-note/shared';

export type ItemActions = {
  /** 文章和随记的标题由正文生成，不提供重命名 */
  onRename?: () => void;
  onDelete: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onPublish?: () => void;
  onRepublish?: () => void;
  onUnpublish?: () => void;
  /** Replaces the default delete explanation when this note is published. */
  deleteDetail?: string;
};

export type ItemActionSheetState = {
  item: Note;
  actions: ItemActions;
};

type Listener = (state: ItemActionSheetState | null) => void;

let listener: Listener | null = null;
let current: ItemActionSheetState | null = null;

export function subscribeItemActionSheet(next: Listener): () => void {
  listener = next;
  next(current);
  return () => {
    if (listener === next) {
      listener = null;
    }
  };
}

export function dismissItemActionSheet(): void {
  current = null;
  listener?.(null);
}

export function presentItemActions(item: Note, actions: ItemActions): void {
  current = { item, actions };
  listener?.(current);
}
