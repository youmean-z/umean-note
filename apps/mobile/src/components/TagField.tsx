import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { normalizeTags, suggestTags, type TagCount } from '@umean-note/shared';
import { useAppSettings } from '../hooks/useAppSettings';

type TagFieldProps = {
  tags: string[];
  counts: TagCount[];
  readOnly: boolean;
  onChange: (tags: string[]) => void;
};

export function TagField({ tags, counts, readOnly, onChange }: TagFieldProps) {
  const { colors } = useAppSettings();
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const matches = useMemo(
    () => suggestTags(counts, draft).filter((tag) => !tags.includes(tag)),
    [counts, draft, tags],
  );

  const commit = (raw: string) => {
    const next = normalizeTags([...tags, raw]);
    if (next.length !== tags.length || next.some((tag, index) => tag !== tags[index])) {
      onChange(next);
    }
    setDraft('');
  };

  if (readOnly && tags.length === 0) {
    return null;
  }

  return (
    <View style={styles.field}>
      <View style={styles.row}>
        {tags.map((tag) => (
          <View
            key={tag}
            style={[styles.chip, { backgroundColor: colors.bg, borderColor: colors.line }]}
          >
            <Text style={[styles.chipText, { color: colors.ink }]}>{tag}</Text>
            {readOnly ? null : (
              <Pressable
                hitSlop={6}
                accessibilityLabel={`移除标签 ${tag}`}
                onPress={() => onChange(tags.filter((item) => item !== tag))}
              >
                <Text style={[styles.remove, { color: colors.muted }]}>×</Text>
              </Pressable>
            )}
          </View>
        ))}
        {readOnly ? null : (
          <TextInput
            value={draft}
            onChangeText={(value) => {
              setDraft(value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onSubmitEditing={() => {
              if (draft.trim()) {
                commit(draft);
              }
            }}
            onKeyPress={({ nativeEvent }) => {
              if (nativeEvent.key === 'Backspace' && draft === '' && tags.length > 0) {
                onChange(tags.slice(0, -1));
              }
            }}
            placeholder="添加标签"
            placeholderTextColor={colors.muted}
            style={[styles.input, { color: colors.ink }]}
            returnKeyType="done"
            accessibilityLabel="添加标签"
          />
        )}
      </View>
      {!readOnly && open && matches.length > 0 ? (
        <View style={[styles.suggest, { backgroundColor: colors.bg, borderColor: colors.line }]}>
          {matches.map((tag) => (
            <Pressable
              key={tag}
              style={[styles.suggestItem, { backgroundColor: colors.paper, borderColor: colors.line }]}
              onPress={() => commit(tag)}
            >
              <Text style={[styles.suggestText, { color: colors.ink }]}>{tag}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    minHeight: 26,
  },
  chip: {
    height: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  chipText: {
    fontSize: 12,
    lineHeight: 16,
  },
  remove: {
    width: 14,
    height: 14,
    fontSize: 13,
    lineHeight: 14,
    textAlign: 'center',
  },
  input: {
    height: 26,
    minWidth: 72,
    fontSize: 12,
    lineHeight: 16,
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  suggest: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    padding: 8,
  },
  suggestItem: {
    height: 26,
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  suggestText: {
    fontSize: 12,
  },
});
