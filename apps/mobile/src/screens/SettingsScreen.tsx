import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ScreenHeader } from '../components/ScreenHeader';
import { useAppSettings } from '../hooks/useAppSettings';
import { THEME_LABEL, THEME_ORDER, type ThemePref } from '../theme';

type SettingsScreenProps = {
  onBack: () => void;
};

export function SettingsScreen({ onBack }: SettingsScreenProps) {
  const {
    colors,
    themePref,
    setThemePref,
    syncServerUrl,
    setSyncServerUrl,
    syncApiKey,
    setSyncApiKey,
  } = useAppSettings();

  const [urlDraft, setUrlDraft] = useState(syncServerUrl);
  const [keyDraft, setKeyDraft] = useState(syncApiKey);

  useEffect(() => {
    setUrlDraft(syncServerUrl);
  }, [syncServerUrl]);

  useEffect(() => {
    setKeyDraft(syncApiKey);
  }, [syncApiKey]);

  const commitUrl = () => {
    const next = urlDraft.trim();
    setUrlDraft(next);
    if (next !== syncServerUrl) {
      setSyncServerUrl(next);
    }
  };

  const commitKey = () => {
    if (keyDraft !== syncApiKey) {
      setSyncApiKey(keyDraft);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title="设置" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>外观</Text>
        <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
          <Text style={[styles.rowLabel, { color: colors.ink }]}>亮暗模式</Text>
          <View style={styles.segmentRow}>
            {THEME_ORDER.map((pref) => {
              const active = pref === themePref;
              return (
                <Pressable
                  key={pref}
                  style={[
                    styles.segment,
                    {
                      backgroundColor: active ? colors.accentSoft : colors.bg,
                      borderColor: active ? colors.accent : colors.line,
                    },
                  ]}
                  onPress={() => setThemePref(pref as ThemePref)}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? colors.accent : colors.muted },
                    ]}
                  >
                    {THEME_LABEL[pref]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.muted }]}>同步</Text>
        <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
          <Text style={[styles.rowLabel, { color: colors.ink }]}>服务器地址</Text>
          <TextInput
            style={[
              styles.input,
              {
                color: colors.ink,
                borderColor: colors.line,
                backgroundColor: colors.paper,
              },
            ]}
            value={urlDraft}
            onChangeText={setUrlDraft}
            onBlur={commitUrl}
            onSubmitEditing={commitUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="https://example.com"
            placeholderTextColor={colors.muted}
          />
          <Text style={[styles.hint, { color: colors.muted }]}>
            个人同步服务的根地址，暂不自动同步。
          </Text>

          <Text style={[styles.rowLabel, styles.rowGap, { color: colors.ink }]}>API Key</Text>
          <TextInput
            style={[
              styles.input,
              {
                color: colors.ink,
                borderColor: colors.line,
                backgroundColor: colors.paper,
              },
            ]}
            value={keyDraft}
            onChangeText={setKeyDraft}
            onBlur={commitKey}
            onSubmitEditing={commitKey}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            placeholder="粘贴服务端发放的 Key"
            placeholderTextColor={colors.muted}
          />
          <Text style={[styles.hint, { color: colors.muted }]}>
            保存在本机设置库中，后续同步接口会读取。
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
    marginBottom: 4,
    marginLeft: 4,
  },
  card: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 10,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowGap: {
    marginTop: 8,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  hint: {
    fontSize: 12,
    lineHeight: 17,
  },
});
