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
import {
  insertSnippetContentAtCaret,
  titleFromContent,
  type Note,
  type NoteContent,
  type NoteId,
  type NoteService,
} from '@umean-note/shared';
import { ArticleDrawer } from '../components/ArticleDrawer';
import { ScreenHeader } from '../components/ScreenHeader';
import { useAppSettings } from '../hooks/useAppSettings';
import { useMobileEditor } from '../hooks/useMobileEditor';
import type { ColorTokens } from '../theme';

type EditorScreenProps = {
  service: NoteService | null;
  activeId: NoteId | null;
  title: string;
  headingMode: 'document' | 'chunk';
  snippets: Note[];
  canInsertSnippet: boolean;
  showArticleDrawer: boolean;
  bookTitle: string;
  bookNotes: Note[];
  drawerOpen: boolean;
  onOpenDrawer: () => void;
  onCloseDrawer: () => void;
  onSelectArticle: (id: NoteId) => void;
  onCreateArticle: () => void;
  onBack: () => void;
  onSaved: () => Promise<unknown>;
};

function buildToolbarTheme(colors: ColorTokens) {
  return {
    toolbar: {
      toolbarBody: {
        flexGrow: 0,
        flexShrink: 0,
        height: 40,
        minHeight: 40,
        maxHeight: 40,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderBottomWidth: 0,
        borderTopColor: colors.line,
        backgroundColor: colors.panel,
        minWidth: '100%' as const,
      },
      toolbarButton: {
        paddingHorizontal: 6,
        backgroundColor: colors.panel,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
      },
      iconWrapper: {
        borderRadius: 4,
        backgroundColor: colors.panel,
        padding: 2,
      },
      icon: {
        height: 20,
        width: 20,
        tintColor: colors.muted,
      },
      iconWrapperActive: {
        backgroundColor: colors.accentSoft,
      },
      iconActive: {
        tintColor: colors.accent,
      },
    },
  };
}

export function EditorScreen({
  service,
  activeId,
  title,
  headingMode,
  snippets,
  canInsertSnippet,
  showArticleDrawer,
  bookTitle,
  bookNotes,
  drawerOpen,
  onOpenDrawer,
  onCloseDrawer,
  onSelectArticle,
  onCreateArticle,
  onBack,
  onSaved,
}: EditorScreenProps) {
  const { colors } = useAppSettings();
  const [pickerOpen, setPickerOpen] = useState(false);
  const scheduleSaveRef = useRef<() => void>(() => undefined);
  const insertCaretRef = useRef<number>(1);

  const bridges = useMemo(
    () =>
      createTenTapBridges({
        headingPolicy: { mode: headingMode },
      }),
    [headingMode],
  );

  const toolbarTheme = useMemo(() => buildToolbarTheme(colors), [colors]);

  const editor = useEditorBridge({
    customSource: editorHtml,
    bridgeExtensions: bridges,
    autofocus: false,
    avoidIosKeyboard: true,
    theme: toolbarTheme as never,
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

  const openSnippetPicker = () => {
    const selection = editor.getEditorState().selection;
    insertCaretRef.current = selection?.from ?? 1;
    setPickerOpen(true);
  };

  const handlePickSnippet = async (snippetId: NoteId) => {
    setPickerOpen(false);
    if (!service || !activeId) {
      return;
    }
    await persistCurrent();
    const snippet = await service.get(snippetId);
    if (!snippet || snippet.kind !== 'snippet') {
      return;
    }
    const currentJson = (await editor.getJSON()) as NoteContent;
    const next = insertSnippetContentAtCaret(
      currentJson,
      insertCaretRef.current,
      snippet.content,
    );
    editor.setContent(next);
    await service.saveContent(activeId, next, titleFromContent(next));
    await service.citeSnippet(snippetId, activeId);
    await onSaved();
  };

  const handleSelectArticle = async (noteId: NoteId) => {
    if (noteId === activeId) {
      onCloseDrawer();
      return;
    }
    await persistCurrent();
    onSelectArticle(noteId);
  };

  const handleCreateArticle = async () => {
    await persistCurrent();
    onCreateArticle();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.paper }]}>
      <ScreenHeader
        title={title || '未命名'}
        onBack={() => void handleBack()}
        rightLabel={showArticleDrawer ? '文章' : undefined}
        onRightPress={showArticleDrawer ? onOpenDrawer : undefined}
      />
      <View style={styles.editor}>
        <RichText editor={editor} />
      </View>

      <View
        style={[
          styles.toolbarRow,
          { borderTopColor: colors.line, backgroundColor: colors.panel },
        ]}
      >
        <View style={styles.toolbarGrow}>
          <Toolbar editor={editor} hidden={false} />
        </View>
        {canInsertSnippet ? (
          <Pressable
            style={[styles.snippetBtn, { borderLeftColor: colors.line }]}
            onPress={openSnippetPicker}
            hitSlop={6}
          >
            <Text style={[styles.snippetBtnText, { color: colors.accent }]}>随记</Text>
          </Pressable>
        ) : null}
      </View>

      {showArticleDrawer ? (
        <ArticleDrawer
          visible={drawerOpen}
          bookTitle={bookTitle}
          notes={bookNotes}
          activeId={activeId}
          onClose={onCloseDrawer}
          onSelect={(id) => void handleSelectArticle(id)}
          onCreate={() => void handleCreateArticle()}
        />
      ) : null}

      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setPickerOpen(false)}>
          <Pressable
            style={[styles.sheet, { backgroundColor: colors.panel }]}
            onPress={(event) => event.stopPropagation()}
          >
            <Text style={[styles.sheetTitle, { color: colors.ink }]}>选择随记</Text>
            <FlatList
              data={snippets}
              keyExtractor={(item) => String(item.id)}
              ListEmptyComponent={
                <Text style={[styles.empty, { color: colors.muted }]}>还没有随记</Text>
              }
              renderItem={({ item }) => (
                <Pressable
                  style={[styles.sheetItem, { borderTopColor: colors.line }]}
                  onPress={() => void handlePickSnippet(item.id)}
                >
                  <Text style={[styles.sheetItemText, { color: colors.ink }]}>{item.title}</Text>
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
  },
  editor: {
    flex: 1,
    minHeight: 0,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    height: 40,
  },
  toolbarGrow: {
    flex: 1,
    minWidth: 0,
    height: 40,
  },
  snippetBtn: {
    paddingHorizontal: 12,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  snippetBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(28, 25, 23, 0.35)',
  },
  sheet: {
    maxHeight: '60%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 24,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '600',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  empty: {
    padding: 24,
    textAlign: 'center',
  },
  sheetItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sheetItemText: {
    fontSize: 15,
  },
});
