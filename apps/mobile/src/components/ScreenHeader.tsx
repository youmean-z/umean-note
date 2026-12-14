import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppSettings } from '../hooks/useAppSettings';

type ScreenHeaderProps = {
  title: string;
  onBack?: () => void;
  onSettingsPress?: () => void;
  rightLabel?: string;
  onRightPress?: () => void;
  secondaryLabel?: string;
  onSecondaryPress?: () => void;
};

export function ScreenHeader({
  title,
  onBack,
  onSettingsPress,
  rightLabel,
  onRightPress,
  secondaryLabel,
  onSecondaryPress,
}: ScreenHeaderProps) {
  const { colors } = useAppSettings();

  return (
    <View
      style={[
        styles.header,
        { borderBottomColor: colors.line, backgroundColor: colors.panel },
      ]}
    >
      <View style={styles.side}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={8} style={styles.sideHit}>
            <Text style={[styles.back, { color: colors.muted }]}>←</Text>
          </Pressable>
        ) : onSettingsPress ? (
          <Pressable
            onPress={onSettingsPress}
            hitSlop={8}
            style={styles.sideHit}
            accessibilityRole="button"
            accessibilityLabel="设置"
          >
            <Text style={[styles.settingsText, { color: colors.muted }]}>设置</Text>
          </Pressable>
        ) : (
          <View style={styles.sidePlaceholder} />
        )}
      </View>

      <Text style={[styles.title, { color: colors.ink }]} numberOfLines={1}>
        {title}
      </Text>

      <View style={[styles.side, styles.sideRight]}>
        {secondaryLabel && onSecondaryPress ? (
          <Pressable style={styles.ghostBtn} onPress={onSecondaryPress}>
            <Text style={[styles.ghostText, { color: colors.accent }]}>{secondaryLabel}</Text>
          </Pressable>
        ) : null}
        {rightLabel && onRightPress ? (
          <Pressable
            style={[styles.btn, { backgroundColor: colors.accent }]}
            onPress={onRightPress}
          >
            <Text style={styles.btnText}>{rightLabel}</Text>
          </Pressable>
        ) : secondaryLabel ? null : (
          <View style={styles.sidePlaceholder} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  side: {
    minWidth: 88,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sideRight: {
    justifyContent: 'flex-end',
  },
  sideHit: {
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  sidePlaceholder: {
    width: 24,
    height: 24,
  },
  back: {
    fontSize: 20,
  },
  settingsText: {
    fontSize: 15,
    fontWeight: '500',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
  },
  btn: {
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
    fontSize: 13,
    fontWeight: '600',
  },
});
