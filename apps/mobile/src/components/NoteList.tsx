import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Note } from '@umean-note/shared';
import { colors } from '../theme';

type NoteListProps = {
  items: Note[];
  emptyLabel: string;
  onPress: (item: Note) => void;
  onLongPress: (item: Note) => void;
  subtitle?: (item: Note) => string | undefined;
};

export function NoteList({
  items,
  emptyLabel,
  onPress,
  onLongPress,
  subtitle,
}: NoteListProps) {
  return (
    <FlatList
      style={styles.list}
      data={items}
      keyExtractor={(item) => String(item.id)}
      ListEmptyComponent={<Text style={styles.empty}>{emptyLabel}</Text>}
      renderItem={({ item }) => (
        <Pressable
          style={styles.item}
          onPress={() => onPress(item)}
          onLongPress={() => onLongPress(item)}
        >
          <View style={styles.itemBody}>
            <Text style={styles.itemTitle} numberOfLines={1}>
              {item.title}
            </Text>
            {subtitle?.(item) ? (
              <Text style={styles.itemMeta} numberOfLines={1}>
                {subtitle(item)}
              </Text>
            ) : null}
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  empty: {
    padding: 24,
    textAlign: 'center',
    color: colors.muted,
    fontSize: 14,
  },
  item: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    backgroundColor: colors.panel,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemBody: {
    flex: 1,
    minWidth: 0,
  },
  itemTitle: {
    fontSize: 15,
    color: colors.ink,
    fontWeight: '500',
  },
  itemMeta: {
    marginTop: 4,
    fontSize: 12,
    color: colors.muted,
  },
  chevron: {
    fontSize: 20,
    color: colors.muted,
  },
});
