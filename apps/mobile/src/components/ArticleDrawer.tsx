import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Note, NoteId } from '@umean-note/shared';
import { useAppSettings } from '../hooks/useAppSettings';
import { presentItemActions } from '../itemActions';

type ArticleDrawerProps = {
  visible: boolean;
  bookTitle: string;
  notes: Note[];
  activeId: NoteId | null;
  onClose: () => void;
  onSelect: (id: NoteId) => void;
  onCreate: () => void;
  onDelete: (id: NoteId) => void;
  onMove: (id: NoteId, delta: -1 | 1) => void;
};

export function ArticleDrawer({
  visible,
  bookTitle,
  notes,
  activeId,
  onClose,
  onSelect,
  onCreate,
  onDelete,
  onMove,
}: ArticleDrawerProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppSettings();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.panel,
            {
              paddingTop: insets.top + 8,
              paddingBottom: insets.bottom + 8,
              backgroundColor: colors.panel,
              borderRightColor: colors.line,
            },
          ]}
        >
          <Text style={[styles.title, { color: colors.ink }]} numberOfLines={1}>
            {bookTitle || '文章'}
          </Text>
          <Text style={[styles.hint, { color: colors.muted }]}>长按文章可排序或删除</Text>
          <Pressable
            style={[styles.createBtn, { backgroundColor: colors.accent }]}
            onPress={onCreate}
          >
            <Text style={styles.createText}>新建文章</Text>
          </Pressable>
          <FlatList
            data={notes}
            keyExtractor={(item) => String(item.id)}
            ListEmptyComponent={
              <Text style={[styles.empty, { color: colors.muted }]}>还没有文章</Text>
            }
            renderItem={({ item }) => {
              const active = item.id === activeId;
              return (
                <Pressable
                  style={[
                    styles.item,
                    active ? { backgroundColor: colors.accentSoft } : null,
                  ]}
                  onPress={() => onSelect(item.id)}
                  onLongPress={() =>
                    presentItemActions(item, {
                      onDelete: () => onDelete(item.id),
                      onMoveUp: () => onMove(item.id, -1),
                      onMoveDown: () => onMove(item.id, 1),
                    })
                  }
                >
                  <Text
                    style={[
                      styles.itemText,
                      {
                        color: active ? colors.accent : colors.ink,
                        fontWeight: active ? '600' : '400',
                      },
                    ]}
                    numberOfLines={2}
                  >
                    {item.title}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 25, 23, 0.35)',
  },
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '78%',
    maxWidth: 320,
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    paddingHorizontal: 4,
    marginBottom: 4,
  },
  hint: {
    fontSize: 12,
    paddingHorizontal: 4,
    marginBottom: 10,
  },
  createBtn: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 12,
  },
  createText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  empty: {
    padding: 16,
    textAlign: 'center',
  },
  item: {
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 8,
  },
  itemText: {
    fontSize: 15,
  },
});
