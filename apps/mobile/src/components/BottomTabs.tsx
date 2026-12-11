import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppSettings } from '../hooks/useAppSettings';
import type { MobileTab } from '../hooks/useMobileLibrary';

type BottomTabsProps = {
  tab: MobileTab;
  onChange: (tab: MobileTab) => void;
};

const TABS: { id: MobileTab; glyph: string; label: string }[] = [
  { id: 'random', glyph: '✎', label: '随记' },
  { id: 'shelf', glyph: '☰', label: '笔记' },
];

export function BottomTabs({ tab, onChange }: BottomTabsProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppSettings();

  return (
    <View
      style={[
        styles.bar,
        {
          paddingBottom: Math.max(insets.bottom, 8),
          borderTopColor: colors.line,
          backgroundColor: colors.panel,
        },
      ]}
    >
      {TABS.map((item) => {
        const active = item.id === tab;
        const tint = active ? colors.accent : colors.muted;
        return (
          <Pressable
            key={item.id}
            style={styles.item}
            onPress={() => onChange(item.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
          >
            <Text style={[styles.glyph, { color: tint }]}>{item.glyph}</Text>
            <Text style={[styles.label, { color: tint, fontWeight: active ? '700' : '500' }]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
  },
  item: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  glyph: {
    fontSize: 16,
    lineHeight: 20,
  },
  label: {
    fontSize: 14,
  },
});
