import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import { useAppSettings } from '../hooks/useAppSettings';

type NoticeModalProps = {
  message: string | null;
  onClose: () => void;
};

export function NoticeModal({ message, onClose }: NoticeModalProps) {
  const { colors } = useAppSettings();

  return (
    <Modal visible={message != null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.panel }]}
          onPress={(event) => event.stopPropagation()}
        >
          <Text style={[styles.message, { color: colors.ink }]}>{message}</Text>
          <Pressable style={[styles.btn, { backgroundColor: colors.accent }]} onPress={onClose}>
            <Text style={styles.btnText}>好</Text>
          </Pressable>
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
  message: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 16,
  },
  btn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  btnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
