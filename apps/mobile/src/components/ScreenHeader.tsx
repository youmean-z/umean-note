import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

type ScreenHeaderProps = {
  title: string;
  onBack?: () => void;
  rightLabel?: string;
  onRightPress?: () => void;
  secondaryLabel?: string;
  onSecondaryPress?: () => void;
};

export function ScreenHeader({
  title,
  onBack,
  rightLabel,
  onRightPress,
  secondaryLabel,
  onSecondaryPress,
}: ScreenHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.left}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={8}>
            <Text style={styles.back}>←</Text>
          </Pressable>
        ) : null}
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <View style={styles.right}>
        {secondaryLabel && onSecondaryPress ? (
          <Pressable style={styles.ghostBtn} onPress={onSecondaryPress}>
            <Text style={styles.ghostText}>{secondaryLabel}</Text>
          </Pressable>
        ) : null}
        {rightLabel && onRightPress ? (
          <Pressable style={styles.btn} onPress={onRightPress}>
            <Text style={styles.btnText}>{rightLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    backgroundColor: colors.panel,
    gap: 12,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  back: {
    fontSize: 20,
    color: colors.muted,
    paddingRight: 4,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: colors.ink,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btn: {
    backgroundColor: colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  btnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  ghostBtn: {
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  ghostText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '600',
  },
});
