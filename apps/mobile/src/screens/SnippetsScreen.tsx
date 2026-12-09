import { View } from 'react-native';
import type { Note, NoteId } from '@umean-note/shared';
import { NoteList } from '../components/NoteList';
import { ScreenHeader } from '../components/ScreenHeader';
import { presentItemActions } from '../itemActions';

type SnippetsScreenProps = {
  snippets: Note[];
  onBack: () => void;
  onOpen: (id: NoteId) => void;
  onCreate: () => void;
  onRename: (item: Note) => void;
  onDelete: (id: NoteId) => void;
};

export function SnippetsScreen({
  snippets,
  onBack,
  onOpen,
  onCreate,
  onRename,
  onDelete,
}: SnippetsScreenProps) {
  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader
        title="随记"
        onBack={onBack}
        rightLabel="新建"
        onRightPress={onCreate}
      />
      <NoteList
        items={snippets}
        emptyLabel="还没有随记"
        onPress={(item) => onOpen(item.id)}
        onLongPress={(item) =>
          presentItemActions(item, {
            onRename: () => onRename(item),
            onDelete: () => onDelete(item.id),
          })
        }
        subtitle={(item) =>
          item.citedIn.length === 0 ? '尚未写入文章' : `已写入 ${item.citedIn.length} 篇`
        }
      />
    </View>
  );
}
