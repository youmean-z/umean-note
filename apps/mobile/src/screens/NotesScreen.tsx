import { View } from 'react-native';
import type { Note, NoteId } from '@umean-note/shared';
import { NoteList } from '../components/NoteList';
import { ScreenHeader } from '../components/ScreenHeader';
import { presentItemActions } from '../itemActions';

type NotesScreenProps = {
  bookTitle: string;
  notes: Note[];
  onBack: () => void;
  onOpenNote: (id: NoteId) => void;
  onCreate: () => void;
  onRename: (item: Note) => void;
  onDelete: (id: NoteId) => void;
  onMove: (id: NoteId, delta: -1 | 1) => void;
};

export function NotesScreen({
  bookTitle,
  notes,
  onBack,
  onOpenNote,
  onCreate,
  onRename,
  onDelete,
  onMove,
}: NotesScreenProps) {
  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title={bookTitle}
        onBack={onBack}
        rightLabel="新建"
        onRightPress={onCreate}
      />
      <NoteList
        items={notes}
        emptyLabel="这本书还没有笔记"
        onPress={(item) => onOpenNote(item.id)}
        onLongPress={(item) =>
          presentItemActions(item, {
            onRename: () => onRename(item),
            onDelete: () => onDelete(item.id),
            onMoveUp: () => onMove(item.id, -1),
            onMoveDown: () => onMove(item.id, 1),
          })
        }
        subtitle={(item) => new Date(item.updatedAt).toLocaleString()}
      />
    </View>
  );
}
