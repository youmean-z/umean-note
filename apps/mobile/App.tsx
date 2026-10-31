import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { RichText, useEditorBridge } from '@10play/tentap-editor';
import { createTenTapBridges } from 'umean/tentap';
import { editorHtml } from 'umean/tentap/editor-html';
import type { Note, NoteId, NoteService } from '@umean-note/shared';
import { getMobileNoteService } from './src/noteService';

export function App() {
  const [service, setService] = useState<NoteService | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [activeId, setActiveId] = useState<NoteId | null>(null);
  const [booted, setBooted] = useState(false);

  const editor = useEditorBridge({
    customSource: editorHtml,
    bridgeExtensions: createTenTapBridges({
      headingPolicy: { mode: 'document' },
    }),
    autofocus: false,
    avoidIosKeyboard: true,
  });

  const refresh = useCallback(async (svc: NoteService) => {
    const list = await svc.list();
    setNotes(list);
    return list;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const svc = await getMobileNoteService();
      if (cancelled) {
        return;
      }
      setService(svc);
      let list = await refresh(svc);
      if (list.length === 0) {
        const note = await svc.create({
          title: '移动端笔记',
          content: {
            type: 'doc',
            content: [
              {
                type: 'heading',
                attrs: { level: 1 },
                content: [{ type: 'text', text: '移动端笔记' }],
              },
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: '基于 umean/tentap。与桌面端共用 @umean-note/shared 与 TipTap JSON。',
                  },
                ],
              },
            ],
          },
        });
        list = await refresh(svc);
        setActiveId(note.id);
      } else {
        setActiveId(list[0]!.id);
      }
      setBooted(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  useEffect(() => {
    if (!booted || !activeId || !service) {
      return;
    }
    void service.get(activeId).then((note) => {
      if (!note) {
        return;
      }
      editor.setContent(
        `<h1>${escapeHtml(note.title)}</h1><p>开始编辑…（架构阶段：列表与编辑器已接通）</p>`,
      );
    });
  }, [activeId, booted, editor, service]);

  const onCreate = async () => {
    if (!service) {
      return;
    }
    const note = await service.create();
    await refresh(service);
    setActiveId(note.id);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <Text style={styles.brand}>umean-note</Text>
          <Pressable style={styles.btn} onPress={() => void onCreate()}>
            <Text style={styles.btnText}>新建</Text>
          </Pressable>
        </View>
        <View style={styles.body}>
          <FlatList
            style={styles.list}
            data={notes}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <Pressable
                style={[styles.item, item.id === activeId && styles.itemActive]}
                onPress={() => setActiveId(item.id)}
              >
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {item.title}
                </Text>
              </Pressable>
            )}
          />
          <View style={styles.editor}>
            <RichText editor={editor} />
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F6F4EF',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E7E5E4',
    backgroundColor: '#FFFCF7',
  },
  brand: {
    fontSize: 17,
    fontWeight: '600',
    color: '#1C1917',
  },
  btn: {
    backgroundColor: '#0F766E',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  btnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  body: {
    flex: 1,
  },
  list: {
    maxHeight: 140,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E7E5E4',
    backgroundColor: '#FFFCF7',
  },
  item: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  itemActive: {
    backgroundColor: '#CCFBF1',
  },
  itemTitle: {
    fontSize: 15,
    color: '#1C1917',
    fontWeight: '500',
  },
  editor: {
    flex: 1,
    backgroundColor: '#fff',
  },
});
