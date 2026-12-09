import { View } from 'react-native';
import type { Note, NoteId } from '@umean-note/shared';
import { NoteList } from '../components/NoteList';
import { ScreenHeader } from '../components/ScreenHeader';
import { presentItemActions } from '../itemActions';

type BooksScreenProps = {
  shelfTitle: string;
  books: Note[];
  noteCount: (bookId: NoteId) => number;
  onBack: () => void;
  onOpenBook: (id: NoteId) => void;
  onCreate: () => void;
  onRename: (item: Note) => void;
  onDelete: (id: NoteId) => void;
  onMove: (id: NoteId, delta: -1 | 1) => void;
};

export function BooksScreen({
  shelfTitle,
  books,
  noteCount,
  onBack,
  onOpenBook,
  onCreate,
  onRename,
  onDelete,
  onMove,
}: BooksScreenProps) {
  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title={shelfTitle}
        onBack={onBack}
        rightLabel="新建书"
        onRightPress={onCreate}
      />
      <NoteList
        items={books}
        emptyLabel="这层还没有书"
        onPress={(item) => onOpenBook(item.id)}
        onLongPress={(item) =>
          presentItemActions(item, {
            onRename: () => onRename(item),
            onDelete: () => onDelete(item.id),
            onMoveUp: () => onMove(item.id, -1),
            onMoveDown: () => onMove(item.id, 1),
          })
        }
        subtitle={(item) => `${noteCount(item.id)} 篇笔记`}
      />
    </View>
  );
}
