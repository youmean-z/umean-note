import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppSettings } from '../hooks/useAppSettings';

type PromptModalProps = {
  visible: boolean;
  title: string;
  defaultValue: string;
  onCancel: () => void;
  onConfirm: (value: string) => void;
};

export function PromptModal({
  visible,
  title,
  defaultValue,
  onCancel,
  onConfirm,
}: PromptModalProps) {
  const { colors } = useAppSettings();
  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    if (visible) {
      setValue(defaultValue);
    }
  }, [visible, defaultValue]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.panel }]}
          onPress={(event) => event.stopPropagation()}
        >
          <Text style={[styles.title, { color: colors.ink }]}>{title}</Text>
          <TextInput
            style={[
              styles.input,
              {
                borderColor: colors.line,
                color: colors.ink,
                backgroundColor: colors.paper,
              },
            ]}
            value={value}
            onChangeText={setValue}
            autoFocus
            selectTextOnFocus
            onSubmitEditing={() => {
              const next = value.trim();
              if (next) {
                onConfirm(next);
              }
            }}
          />
          <View style={styles.actions}>
            <Pressable style={styles.ghostBtn} onPress={onCancel}>
              <Text style={[styles.ghostText, { color: colors.muted }]}>取消</Text>
            </Pressable>
            <Pressable
              style={[
                styles.btn,
                { backgroundColor: colors.accent },
                !value.trim() ? styles.btnDisabled : null,
              ]}
              disabled={!value.trim()}
              onPress={() => onConfirm(value.trim())}
            >
              <Text style={styles.btnText}>确定</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 25, 23, 0.35)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    borderRadius: 12,
    padding: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 16,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  ghostBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  ghostText: {
    fontSize: 14,
    fontWeight: '500',
  },
  btn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  btnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
