import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { plainTextFromContent, type Note, type NoteId } from '@umean-note/shared';
import { ScreenHeader } from '../components/ScreenHeader';
import { presentItemActions } from '../itemActions';
import { colors } from '../theme';

type RandomTabProps = {
  snippets: Note[];
  onOpen: (id: NoteId) => void;
  onCreate: () => void;
  onRename: (item: Note) => void;
  onDelete: (id: NoteId) => void;
};

export function RandomTab({
  snippets,
  onOpen,
  onCreate,
  onRename,
  onDelete,
}: RandomTabProps) {
  return (
    <View style={styles.root}>
      <ScreenHeader title="随记" rightLabel="新建" onRightPress={onCreate} />
      <FlatList
        style={styles.list}
        data={snippets}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={snippets.length === 0 ? styles.emptyContainer : undefined}
        ListEmptyComponent={<Text style={styles.empty}>还没有随记</Text>}
        renderItem={({ item }) => {
          const preview = plainTextFromContent(item.content).trim();
          return (
            <Pressable
              style={styles.card}
              onPress={() => onOpen(item.id)}
              onLongPress={() =>
                presentItemActions(item, {
                  onRename: () => onRename(item),
                  onDelete: () => onDelete(item.id),
                })
              }
            >
              <Text style={styles.cardTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.cardBody} numberOfLines={4}>
                {preview || '（空白）'}
              </Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  list: {
    flex: 1,
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  empty: {
    textAlign: 'center',
    color: colors.muted,
    fontSize: 14,
    padding: 24,
  },
  card: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.panel,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
    marginBottom: 6,
  },
  cardBody: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
});
