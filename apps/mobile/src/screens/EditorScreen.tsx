import { useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { RichText, Toolbar, useEditorBridge } from '@10play/tentap-editor';
import { createTenTapBridges } from 'umean/tentap';
import { editorHtml } from 'umean/tentap/editor-html';
import type { Note, NoteId, NoteService } from '@umean-note/shared';
import { ScreenHeader } from '../components/ScreenHeader';
import { useMobileEditor } from '../hooks/useMobileEditor';
import { colors } from '../theme';

type EditorScreenProps = {
  service: NoteService | null;
  activeId: NoteId | null;
  title: string;
  headingMode: 'document' | 'chunk';
  snippets: Note[];
  canInsertSnippet: boolean;
  onBack: () => void;
  onSaved: () => Promise<unknown>;
  onInsertSnippet: (snippetId: NoteId) => Promise<Note | null>;
};

export function EditorScreen({
  service,
  activeId,
  title,
  headingMode,
  snippets,
  canInsertSnippet,
  onBack,
  onSaved,
  onInsertSnippet,
}: EditorScreenProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const scheduleSaveRef = useRef<() => void>(() => undefined);

  const bridges = useMemo(
    () =>
      createTenTapBridges({
        headingPolicy: { mode: headingMode },
      }),
    [headingMode],
  );

  const editor = useEditorBridge({
    customSource: editorHtml,
    bridgeExtensions: bridges,
    autofocus: false,
    avoidIosKeyboard: true,
    onChange: () => {
      scheduleSaveRef.current();
    },
  });

  const { persistCurrent, scheduleSave } = useMobileEditor({
    editor,
    service,
    activeId,
    enabled: true,
    onSaved,
  });
  scheduleSaveRef.current = scheduleSave;

  const handleBack = async () => {
    await persistCurrent();
    onBack();
  };

  const handlePickSnippet = async (snippetId: NoteId) => {
    setPickerOpen(false);
    await persistCurrent();
    const updated = await onInsertSnippet(snippetId);
    if (updated?.content) {
      editor.setContent(updated.content);
    }
    await onSaved();
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={title || '未命名'}
        onBack={() => void handleBack()}
        secondaryLabel={canInsertSnippet ? '插入随记' : undefined}
        onSecondaryPress={canInsertSnippet ? () => setPickerOpen(true) : undefined}
      />
      <View style={styles.editor}>
        <RichText editor={editor} />
      </View>
      <Toolbar editor={editor} />

      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setPickerOpen(false)}>
          <Pressable style={styles.sheet} onPress={(event) => event.stopPropagation()}>
            <Text style={styles.sheetTitle}>选择随记</Text>
            <FlatList
              data={snippets}
              keyExtractor={(item) => String(item.id)}
              ListEmptyComponent={<Text style={styles.empty}>还没有随记</Text>}
              renderItem={({ item }) => (
                <Pressable
                  style={styles.sheetItem}
                  onPress={() => void handlePickSnippet(item.id)}
                >
                  <Text style={styles.sheetItemText}>{item.title}</Text>
                </Pressable>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  editor: {
    flex: 1,
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(28, 25, 23, 0.35)',
  },
  sheet: {
    maxHeight: '60%',
    backgroundColor: colors.panel,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 24,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  empty: {
    padding: 24,
    textAlign: 'center',
    color: colors.muted,
  },
  sheetItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  sheetItemText: {
    fontSize: 15,
    color: colors.ink,
  },
});
