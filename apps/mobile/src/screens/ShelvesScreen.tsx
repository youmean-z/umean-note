import { View } from 'react-native';
import type { Note, NoteId } from '@umean-note/shared';
import { NoteList } from '../components/NoteList';
import { ScreenHeader } from '../components/ScreenHeader';
import { presentItemActions } from '../itemActions';

type ShelvesScreenProps = {
  shelves: Note[];
  onOpenShelf: (id: NoteId) => void;
  onOpenSnippets: () => void;
  onCreate: () => void;
  onRename: (item: Note) => void;
  onDelete: (id: NoteId) => void;
  onMove: (id: NoteId, delta: -1 | 1) => void;
};

export function ShelvesScreen({
  shelves,
  onOpenShelf,
  onOpenSnippets,
  onCreate,
  onRename,
  onDelete,
  onMove,
}: ShelvesScreenProps) {
  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="书架"
        secondaryLabel="随记"
        onSecondaryPress={onOpenSnippets}
        rightLabel="新建"
        onRightPress={onCreate}
      />
      <NoteList
        items={shelves}
        emptyLabel="还没有书架"
        onPress={(item) => onOpenShelf(item.id)}
        onLongPress={(item) =>
          presentItemActions(item, {
            onRename: () => onRename(item),
            onDelete: () => onDelete(item.id),
            onMoveUp: () => onMove(item.id, -1),
            onMoveDown: () => onMove(item.id, 1),
          })
        }
        subtitle={(item) => `${item.childOrder.length} 本书`}
      />
    </View>
  );
}
