import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { plainTextFromContent, type Note, type NoteId } from '@umean-note/shared';
import { ScreenHeader } from '../components/ScreenHeader';
import { useAppSettings } from '../hooks/useAppSettings';
import { presentItemActions } from '../itemActions';

type RandomTabProps = {
  snippets: Note[];
  onOpen: (id: NoteId) => void;
  onCreate: () => void;
  onRename: (item: Note) => void;
  onDelete: (id: NoteId) => void;
  onOpenSettings: () => void;
};

export function RandomTab({
  snippets,
  onOpen,
  onCreate,
  onRename,
  onDelete,
  onOpenSettings,
}: RandomTabProps) {
  const { colors } = useAppSettings();

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader
        title="随记"
        onSettingsPress={onOpenSettings}
        rightLabel="新建"
        onRightPress={onCreate}
      />
      <FlatList
        style={styles.list}
        data={snippets}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={snippets.length === 0 ? styles.emptyContainer : undefined}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.muted }]}>还没有随记</Text>
        }
        renderItem={({ item }) => {
          const preview = plainTextFromContent(item.content).trim();
          return (
            <Pressable
              style={[
                styles.card,
                {
                  backgroundColor: colors.panel,
                  borderColor: colors.line,
                },
              ]}
              onPress={() => onOpen(item.id)}
              onLongPress={() =>
                presentItemActions(item, {
                  onRename: () => onRename(item),
                  onDelete: () => onDelete(item.id),
                })
              }
            >
              <Text style={[styles.cardTitle, { color: colors.ink }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[styles.cardBody, { color: colors.muted }]} numberOfLines={4}>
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
    fontSize: 14,
    padding: 24,
  },
  card: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 6,
  },
  cardBody: {
    fontSize: 14,
    lineHeight: 20,
  },
});
