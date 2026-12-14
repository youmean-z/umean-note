import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { firstParagraphPreview, type Note, type NoteId } from '@umean-note/shared';
import { ScreenHeader } from '../components/ScreenHeader';
import { useAppSettings } from '../hooks/useAppSettings';
import { presentItemActions } from '../itemActions';

type RandomTabProps = {
  snippets: Note[];
  tagFilter: string | null;
  onToggleTag: (tag: string) => void;
  onOpen: (id: NoteId) => void;
  onCreate: () => void;
  onDelete: (id: NoteId) => void;
  onOpenSettings: () => void;
};

export function RandomTab({
  snippets,
  tagFilter,
  onToggleTag,
  onOpen,
  onCreate,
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
      {tagFilter ? (
        <Pressable onPress={() => onToggleTag(tagFilter)} style={styles.filter}>
          <Text style={[styles.filterText, { color: colors.muted }]}>标签：{tagFilter} ×</Text>
        </Pressable>
      ) : null}
      <FlatList
        style={styles.list}
        data={snippets}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={snippets.length === 0 ? styles.emptyContainer : undefined}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.muted }]}>
            {tagFilter ? '没有这个标签的笔记' : '还没有随记'}
          </Text>
        }
        renderItem={({ item }) => {
          const preview = firstParagraphPreview(item.content);
          return (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.panel,
                  borderColor: colors.line,
                },
              ]}
            >
              <Pressable
                onPress={() => onOpen(item.id)}
                onLongPress={() =>
                  presentItemActions(item, {
                    onDelete: () => onDelete(item.id),
                  })
                }
              >
              <Text style={[styles.cardTitle, { color: colors.ink }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[styles.cardBody, { color: colors.muted }]} numberOfLines={2}>
                {preview || '（空白）'}
              </Text>
              </Pressable>
              {item.tags.length > 0 ? (
                <View style={styles.tagRow}>
                  {item.tags.map((tag) => {
                    const selected = tagFilter === tag;
                    return (
                      <Pressable
                        key={tag}
                        onPress={() => onToggleTag(tag)}
                        style={[
                          styles.tagChip,
                          {
                            backgroundColor: selected ? colors.accent : colors.bg,
                            borderColor: selected ? colors.accent : colors.line,
                          },
                        ]}
                      >
                        <Text style={[styles.tagText, { color: selected ? '#fff' : colors.muted }]}>
                          {tag}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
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
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  tagChip: {
    height: 20,
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 4,
    paddingHorizontal: 6,
  },
  tagText: {
    fontSize: 11,
    lineHeight: 14,
  },
  filter: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  filterText: {
    fontSize: 12,
  },
});
