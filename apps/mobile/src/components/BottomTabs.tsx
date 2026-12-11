import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MobileTab } from '../hooks/useMobileLibrary';
import { colors } from '../theme';

type BottomTabsProps = {
  tab: MobileTab;
  onChange: (tab: MobileTab) => void;
};

const TABS: { id: MobileTab; label: string }[] = [
  { id: 'random', label: '随记' },
  { id: 'shelf', label: '书架' },
];

export function BottomTabs({ tab, onChange }: BottomTabsProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {TABS.map((item) => {
        const active = item.id === tab;
        return (
          <Pressable
            key={item.id}
            style={styles.item}
            onPress={() => onChange(item.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.label, active ? styles.labelActive : null]}>{item.label}</Text>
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
    borderTopColor: colors.line,
    backgroundColor: colors.panel,
    paddingTop: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.muted,
  },
  labelActive: {
    color: colors.accent,
    fontWeight: '700',
  },
});
