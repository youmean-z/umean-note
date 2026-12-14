import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  dismissItemActionSheet,
  subscribeItemActionSheet,
  type ItemActionSheetState,
} from '../itemActions';
import { useAppSettings } from '../hooks/useAppSettings';
import type { ColorTokens } from '../theme';

type Phase = 'actions' | 'confirmDelete';

export function ItemActionSheet() {
  const insets = useSafeAreaInsets();
  const { colors } = useAppSettings();
  const [state, setState] = useState<ItemActionSheetState | null>(null);
  const [phase, setPhase] = useState<Phase>('actions');

  useEffect(() => subscribeItemActionSheet(setState), []);

  useEffect(() => {
    if (state) {
      setPhase('actions');
    }
  }, [state]);

  const close = () => {
    setPhase('actions');
    dismissItemActionSheet();
  };

  const run = (fn?: () => void) => {
    close();
    fn?.();
  };

  const visible = state != null;
  const item = state?.item;
  const actions = state?.actions;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: colors.panel,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
          onPress={(event) => event.stopPropagation()}
        >
          {phase === 'actions' && item && actions ? (
            <>
              <Text style={[styles.title, { color: colors.ink }]} numberOfLines={1}>
                {item.title}
              </Text>
              {actions.onRename ? (
                <ActionRow
                  colors={colors}
                  label="重命名"
                  onPress={() => run(actions.onRename)}
                />
              ) : null}
              {actions.onMoveUp ? (
                <ActionRow colors={colors} label="上移" onPress={() => run(actions.onMoveUp)} />
              ) : null}
              {actions.onMoveDown ? (
                <ActionRow colors={colors} label="下移" onPress={() => run(actions.onMoveDown)} />
              ) : null}
              {actions.onPublish ? (
                <ActionRow colors={colors} label="发布" onPress={() => run(actions.onPublish)} />
              ) : null}
              {actions.onRepublish ? (
                <ActionRow colors={colors} label="更新发布" onPress={() => run(actions.onRepublish)} />
              ) : null}
              {actions.onUnpublish ? (
                <ActionRow colors={colors} label="撤回发布" onPress={() => run(actions.onUnpublish)} />
              ) : null}
              <ActionRow
                colors={colors}
                label="删除"
                danger
                onPress={() => setPhase('confirmDelete')}
              />
              <ActionRow colors={colors} label="取消" muted onPress={close} />
            </>
          ) : null}

          {phase === 'confirmDelete' && item && actions ? (
            <>
              <Text style={[styles.title, { color: colors.ink }]}>删除「{item.title}」？</Text>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                {actions.deleteDetail ?? '删除后本地列表将不再显示。'}
              </Text>
              <ActionRow
                colors={colors}
                label="确认删除"
                danger
                onPress={() => run(actions.onDelete)}
              />
              <ActionRow
                colors={colors}
                label="取消"
                muted
                onPress={() => setPhase('actions')}
              />
            </>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ActionRow({
  colors,
  label,
  onPress,
  danger,
  muted,
}: {
  colors: ColorTokens;
  label: string;
  onPress: () => void;
  danger?: boolean;
  muted?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        {
          borderTopColor: colors.line,
          backgroundColor: pressed ? colors.accentSoft : 'transparent',
        },
      ]}
      onPress={onPress}
    >
      <Text
        style={[
          styles.rowText,
          { color: danger ? colors.danger : muted ? colors.muted : colors.ink },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(28, 25, 23, 0.35)',
  },
  sheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 16,
    paddingBottom: 12,
    marginTop: -6,
  },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: {
    fontSize: 15,
  },
});
