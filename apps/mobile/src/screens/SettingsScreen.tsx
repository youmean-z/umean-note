import { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ScreenHeader } from '../components/ScreenHeader';
import { useAppSettings } from '../hooks/useAppSettings';
import {
  CODE_BLOCK_LANGUAGE_CHOICES,
  allCodeBlockLanguageIds,
} from '../lib/codeHighlightSettings';
import { THEME_LABEL, THEME_ORDER, type ThemePref } from '../theme';

type SettingsPage = 'home' | 'highlight' | 'sync';

type SettingsScreenProps = {
  onBack: () => void;
};

export function SettingsScreen({ onBack }: SettingsScreenProps) {
  const [page, setPage] = useState<SettingsPage>('home');

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page !== 'home') {
        setPage('home');
        return true;
      }
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack, page]);

  if (page === 'highlight') {
    return <HighlightSettings onBack={() => setPage('home')} />;
  }
  if (page === 'sync') {
    return <SyncSettings onBack={() => setPage('home')} />;
  }
  return (
    <SettingsHome
      onBack={onBack}
      onOpenHighlight={() => setPage('highlight')}
      onOpenSync={() => setPage('sync')}
    />
  );
}

function SettingsHome({
  onBack,
  onOpenHighlight,
  onOpenSync,
}: {
  onBack: () => void;
  onOpenHighlight: () => void;
  onOpenSync: () => void;
}) {
  const { colors, themePref, setThemePref, readOnly, setReadOnly } = useAppSettings();

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title="设置" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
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

        <Text style={[styles.sectionTitle, { color: colors.muted }]}>编辑与同步</Text>
        <Pressable
          style={[styles.card, styles.checkRow, { backgroundColor: colors.panel, borderColor: colors.line }]}
          onPress={() => setReadOnly(!readOnly)}
        >
          <View
            style={[
              styles.checkbox,
              {
                borderColor: readOnly ? colors.accent : colors.line,
                backgroundColor: readOnly ? colors.accent : colors.bg,
              },
            ]}
          >
            {readOnly ? <Text style={styles.checkboxMark}>✓</Text> : null}
          </View>
          <View style={styles.navText}>
            <Text style={[styles.rowLabel, { color: colors.ink }]}>只读</Text>
            <Text style={[styles.hint, { color: colors.muted }]}>
              打开后所有笔记不可编辑，编辑页也可以切换
            </Text>
          </View>
        </Pressable>
        <View
          style={[
            styles.card,
            styles.navCard,
            { backgroundColor: colors.panel, borderColor: colors.line },
          ]}
        >
          <NavRow label="代码高亮" hint="总开关与语言" onPress={onOpenHighlight} />
          <NavRow label="同步" hint="服务器地址与 API Key" divided onPress={onOpenSync} />
        </View>
      </ScrollView>
    </View>
  );
}

function NavRow({
  label,
  hint,
  onPress,
  divided,
}: {
  label: string;
  hint: string;
  onPress: () => void;
  divided?: boolean;
}) {
  const { colors } = useAppSettings();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.navRow,
        divided ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line } : null,
        { backgroundColor: pressed ? colors.accentSoft : 'transparent' },
      ]}
      onPress={onPress}
    >
      <View style={styles.navText}>
        <Text style={[styles.rowLabel, { color: colors.ink }]}>{label}</Text>
        <Text style={[styles.hint, { color: colors.muted }]}>{hint}</Text>
      </View>
      <Text style={[styles.chevron, { color: colors.muted }]}>›</Text>
    </Pressable>
  );
}

function HighlightSettings({ onBack }: { onBack: () => void }) {
  const { colors, codeHighlight, setCodeHighlight } = useAppSettings();
  const enabledSet = useMemo(
    () => new Set(codeHighlight.languages),
    [codeHighlight.languages],
  );

  const toggleHighlight = () => {
    setCodeHighlight({
      ...codeHighlight,
      enabled: !codeHighlight.enabled,
    });
  };

  const toggleLanguage = (id: string) => {
    const next = new Set(enabledSet);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setCodeHighlight({
      ...codeHighlight,
      languages: allCodeBlockLanguageIds().filter((lang) => next.has(lang)),
    });
  };

  const selectAllLanguages = () => {
    setCodeHighlight({
      ...codeHighlight,
      languages: allCodeBlockLanguageIds(),
    });
  };

  const resetLanguages = () => {
    setCodeHighlight({
      enabled: true,
      languages: allCodeBlockLanguageIds(),
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader title="代码高亮" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
          <Pressable style={styles.checkRow} onPress={toggleHighlight}>
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: codeHighlight.enabled ? colors.accent : colors.line,
                  backgroundColor: codeHighlight.enabled ? colors.accent : colors.bg,
                },
              ]}
            >
              {codeHighlight.enabled ? <Text style={styles.checkboxMark}>✓</Text> : null}
            </View>
            <Text style={[styles.rowLabel, { color: colors.ink, flex: 1 }]}>启用语法高亮</Text>
          </Pressable>
          <Text style={[styles.hint, { color: colors.muted }]}>
            关闭后代码块仍可编辑，但不着色。返回编辑页后生效。
          </Text>
          <View style={styles.langToolbar}>
            <Pressable onPress={selectAllLanguages} disabled={!codeHighlight.enabled}>
              <Text
                style={[
                  styles.linkBtn,
                  { color: codeHighlight.enabled ? colors.accent : colors.muted },
                ]}
              >
                全选
              </Text>
            </Pressable>
            <Pressable onPress={resetLanguages}>
              <Text style={[styles.linkBtn, { color: colors.accent }]}>重置默认</Text>
            </Pressable>
          </View>
          {CODE_BLOCK_LANGUAGE_CHOICES.map((item) => {
            const on = enabledSet.has(item.id);
            return (
              <Pressable
                key={item.id}
                style={[styles.checkRow, !codeHighlight.enabled && styles.dimmed]}
                disabled={!codeHighlight.enabled}
                onPress={() => toggleLanguage(item.id)}
              >
                <View
                  style={[
                    styles.checkbox,
                    {
                      borderColor: on ? colors.accent : colors.line,
                      backgroundColor: on ? colors.accent : colors.bg,
                    },
                  ]}
                >
                  {on ? <Text style={styles.checkboxMark}>✓</Text> : null}
                </View>
                <Text style={[styles.langLabel, { color: colors.ink }]}>{item.label}</Text>
                <Text style={[styles.langId, { color: colors.muted }]}>{item.id}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

function SyncSettings({ onBack }: { onBack: () => void }) {
  const { colors, syncServerUrl, setSyncServerUrl, syncApiKey, setSyncApiKey } = useAppSettings();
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
      <ScreenHeader title="同步" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
  navCard: {
    padding: 0,
    gap: 0,
    overflow: 'hidden',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  navText: {
    flex: 1,
    gap: 2,
  },
  chevron: {
    fontSize: 22,
    lineHeight: 22,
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
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxMark: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  langToolbar: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 4,
  },
  linkBtn: {
    fontSize: 13,
    fontWeight: '600',
  },
  langLabel: {
    fontSize: 14,
    flex: 1,
  },
  langId: {
    fontSize: 11,
    fontFamily: 'Menlo',
  },
  dimmed: {
    opacity: 0.45,
  },
});
