import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  RichText,
  useEditorBridge,
  type EditorBridge,
} from '@10play/tentap-editor';
import { createTenTapBridges } from 'umean/tentap';
import { createTenTapEditorHtml } from 'umean/tentap/editor-html';
import { buildToolbarTheme, UmeanTenTapToolbar } from 'umean/tentap/toolbar';
import {
  insertSnippetContentAtCaret,
  titleFromContent,
  type BookPostStatus,
  type Note,
  type NoteContent,
  type NoteId,
  type NoteService,
  type TagCount,
} from '@umean-note/shared';
import { ArticleDrawer } from '../components/ArticleDrawer';
import { TagField } from '../components/TagField';
import { ScreenHeader } from '../components/ScreenHeader';
import { useAppSettings } from '../hooks/useAppSettings';
import { useMobileEditor } from '../hooks/useMobileEditor';
import { contentToPersistedAssets } from '../lib/assets';
import { editorCodeBlockLanguages } from '../lib/codeHighlightSettings';
import { useEditorDocumentTheme } from '../lib/editorDocumentTheme';
import {
  hardRevealCaretSmooth,
  toolbarBottomOffset,
  useKeyboardHeight,
} from '../lib/editorKeyboardScroll';
import { pickLibraryImage, takeCameraImage } from '../lib/pickAndSaveImage';

type ImageCapableEditor = EditorBridge & {
  setImage?: (src: string) => void;
};

type EditorScreenProps = {
  service: NoteService | null;
  activeId: NoteId | null;
  title: string;
  tags: string[];
  tagCounts: TagCount[];
  tagFilter: string | null;
  onToggleTag: (tag: string) => void;
  onChangeTags: (tags: string[]) => void;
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
  onDeleteArticle: (id: NoteId) => void;
  onMoveArticle: (id: NoteId, delta: -1 | 1) => void;
  bookPosts?: BookPostStatus[] | null;
  onPublishArticle?: (id: NoteId) => void;
  onRepublishArticle?: (id: NoteId) => void;
  onUnpublishArticle?: (id: NoteId) => void;
  onBack: () => void;
  onSaved: () => Promise<unknown>;
  persistRef?: MutableRefObject<(() => Promise<void>) | null>;
  imageEpoch?: number;
};

/** 设置变更时用 key 重建，确保 TenTap bridges / 语言表生效 */
export function EditorScreen(props: EditorScreenProps) {
  const { codeHighlight } = useAppSettings();
  const codeBlockLanguages = useMemo(
    () => editorCodeBlockLanguages(codeHighlight),
    [codeHighlight],
  );
  const sessionKey = `${props.headingMode}:${codeHighlight.enabled}:${codeBlockLanguages.join(',')}`;
  return (
    <EditorScreenSession
      key={sessionKey}
      {...props}
      codeBlockLanguages={codeBlockLanguages}
    />
  );
}

type EditorScreenSessionProps = EditorScreenProps & {
  codeBlockLanguages: string[];
};

function EditorScreenSession({
  service,
  activeId,
  title,
  tags,
  tagCounts,
  tagFilter,
  onToggleTag,
  onChangeTags,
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
  onDeleteArticle,
  onMoveArticle,
  bookPosts = null,
  onPublishArticle,
  onRepublishArticle,
  onUnpublishArticle,
  onBack,
  onSaved,
  persistRef,
  imageEpoch = 0,
  codeBlockLanguages,
}: EditorScreenSessionProps) {
  const { colors, resolved, readOnly, setReadOnly } = useAppSettings();
  const { height: keyboardHeight, durationMs: keyboardDurationMs } =
    useKeyboardHeight();
  const keyboardUp = keyboardHeight > 0;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [imageSheetOpen, setImageSheetOpen] = useState(false);
  const scheduleSaveRef = useRef<() => void>(() => undefined);
  const insertCaretRef = useRef<number>(1);

  const bridges = useMemo(
    () =>
      createTenTapBridges({
        headingPolicy: { mode: headingMode },
        codeBlockLanguages,
      }),
    [headingMode, codeBlockLanguages],
  );

  const customSourceRef = useRef<string | null>(null);
  if (customSourceRef.current == null) {
    customSourceRef.current = createTenTapEditorHtml({ theme: resolved });
  }

  const editorTheme = useMemo(
    () => ({
      ...buildToolbarTheme(colors),
      webview: { backgroundColor: colors.paper },
    }),
    [colors],
  );

  const editor = useEditorBridge({
    customSource: customSourceRef.current,
    bridgeExtensions: bridges,
    autofocus: false,
    avoidIosKeyboard: false,
    editable: !readOnly,
    theme: editorTheme as never,
    onChange: () => {
      scheduleSaveRef.current();
    },
  });

  const { persistCurrent, scheduleSave } = useMobileEditor({
    editor,
    service,
    activeId,
    enabled: true,
    imageEpoch,
    onSaved,
  });
  scheduleSaveRef.current = scheduleSave;
  useEffect(() => {
    if (!persistRef) {
      return;
    }
    persistRef.current = persistCurrent;
    return () => {
      persistRef.current = null;
    };
  }, [persistCurrent, persistRef]);
  useEditorDocumentTheme(editor, resolved, colors.paper, colors.ink);

  const handleBack = async () => {
    await persistCurrent();
    onBack();
  };

  const openSnippetPicker = useCallback(() => {
    const selection = editor.getEditorState().selection;
    insertCaretRef.current = selection?.from ?? 1;
    setPickerOpen(true);
  }, [editor]);

  useEffect(() => {
    if (!keyboardUp) {
      hardRevealCaretSmooth(editor, 0, false);
      return;
    }
    const run = () =>
      hardRevealCaretSmooth(editor, keyboardHeight, true, keyboardDurationMs);
    run();
    const t = setTimeout(run, 120);
    return () => clearTimeout(t);
  }, [editor, keyboardUp, keyboardHeight, keyboardDurationMs]);

  const insertImageSrc = useCallback(
    async (src: string) => {
      const bridge = editor as ImageCapableEditor;
      let sent = false;
      for (let i = 0; i < 20; i += 1) {
        const ready = Boolean(
          editor.webviewRef.current &&
            (editor.getEditorState() as { isReady?: boolean }).isReady,
        );
        if (ready && typeof bridge.setImage === 'function') {
          bridge.setImage(src);
          sent = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (!sent && typeof bridge.setImage === 'function') {
        bridge.setImage(src);
      }
      editor.focus();
      scheduleSave();
    },
    [editor, scheduleSave],
  );

  const handlePickImageSource = async (source: 'camera' | 'library') => {
    setImageSheetOpen(false);
    if (activeId == null) {
      return;
    }
    const picked =
      source === 'camera'
        ? await takeCameraImage(activeId)
        : await pickLibraryImage(activeId);
    if (!picked) {
      return;
    }
    await insertImageSrc(picked.dataUri);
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
    const persisted = contentToPersistedAssets(next);
    await service.saveContent(activeId, persisted, titleFromContent(persisted));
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

  const toolbarBottom = toolbarBottomOffset(keyboardHeight);

  return (
    <View style={[styles.root, { backgroundColor: colors.paper }]}>
      <ScreenHeader
        title={title || '未命名'}
        onBack={() => void handleBack()}
        secondaryLabel={readOnly ? '编辑' : '只读'}
        onSecondaryPress={() => setReadOnly(!readOnly)}
        rightLabel={showArticleDrawer ? '文章' : undefined}
        onRightPress={showArticleDrawer ? onOpenDrawer : undefined}
      />
      {activeId != null ? (
        <TagField
          tags={tags}
          counts={tagCounts}
          readOnly={readOnly}
          onChange={onChangeTags}
        />
      ) : null}
      <View style={styles.editorColumn}>
        <View style={[styles.editor, { backgroundColor: colors.paper }]}>
          <RichText editor={editor} />
        </View>

        {keyboardUp && !readOnly ? (
          <UmeanTenTapToolbar
            editor={editor}
            colors={colors}
            headingMode={headingMode}
            canInsertSnippet={canInsertSnippet}
            bottom={toolbarBottom}
            onRequestImage={() => setImageSheetOpen(true)}
            onRequestSnippet={openSnippetPicker}
            snippetIcon={require('../../assets/toolbar/note.png')}
            onAfterCommand={scheduleSave}
          />
        ) : null}
      </View>

      {showArticleDrawer ? (
        <ArticleDrawer
          visible={drawerOpen}
          bookTitle={bookTitle}
          notes={bookNotes}
          activeId={activeId}
          tagFilter={tagFilter}
          onToggleTag={onToggleTag}
          onClose={onCloseDrawer}
          onSelect={(id) => void handleSelectArticle(id)}
          onCreate={() => void handleCreateArticle()}
          onDelete={(id) => void onDeleteArticle(id)}
          onMove={(id, delta) => void onMoveArticle(id, delta)}
          bookPosts={bookPosts}
          onPublish={onPublishArticle}
          onRepublish={onRepublishArticle}
          onUnpublish={onUnpublishArticle}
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
                  <Text style={[styles.sheetItemText, { color: colors.ink }]}>
                    {item.title}
                  </Text>
                </Pressable>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={imageSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setImageSheetOpen(false)}
      >
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setImageSheetOpen(false)}
        >
          <Pressable
            style={[styles.sheet, { backgroundColor: colors.panel }]}
            onPress={(event) => event.stopPropagation()}
          >
            <Text style={[styles.sheetTitle, { color: colors.ink }]}>插入图片</Text>
            <Pressable
              style={[styles.sheetItem, { borderTopColor: colors.line }]}
              onPress={() => void handlePickImageSource('camera')}
            >
              <Text style={[styles.sheetItemText, { color: colors.ink }]}>拍照</Text>
            </Pressable>
            <Pressable
              style={[styles.sheetItem, { borderTopColor: colors.line }]}
              onPress={() => void handlePickImageSource('library')}
            >
              <Text style={[styles.sheetItemText, { color: colors.ink }]}>
                从相册选择
              </Text>
            </Pressable>
            <Pressable
              style={[styles.sheetItem, { borderTopColor: colors.line }]}
              onPress={() => setImageSheetOpen(false)}
            >
              <Text style={[styles.sheetItemText, { color: colors.muted }]}>取消</Text>
            </Pressable>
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
  editorColumn: {
    flex: 1,
    minHeight: 0,
  },
  editor: {
    flex: 1,
    minHeight: 0,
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
