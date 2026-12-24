import { useEffect, useState, useRef } from 'react';
import { ActivityIndicator, AppState, BackHandler, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { BlogCategory, BookPostStatus, Note, NoteId } from '@umean-note/shared';
import {
  listBookPosts,
  publishErrorMessage,
  publishNote,
  PublishRequestError,
  removeAfterUnpublish,
  startSilentSync,
  unpublishNote,
} from '@umean-note/shared';
import { BottomTabs } from './src/components/BottomTabs';
import { ItemActionSheet } from './src/components/ItemActionSheet';
import { NoticeModal } from './src/components/NoticeModal';
import { PromptModal } from './src/components/PromptModal';
import { AppSettingsProvider, useAppSettings } from './src/hooks/useAppSettings';
import { useMobileLibrary } from './src/hooks/useMobileLibrary';
import { EditorScreen } from './src/screens/EditorScreen';
import { RandomTab } from './src/screens/RandomTab';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { ShelfTab } from './src/screens/ShelfTab';
import { createMobileSyncStore } from './src/syncStore';

type RenameState = {
  id: NoteId;
  title: string;
  label: string;
};

function AppShell() {
  const library = useMobileLibrary();
  const { colors, resolved, ready: settingsReady, syncServerUrl, syncApiKey } = useAppSettings();
  const [rename, setRename] = useState<RenameState | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const persistRef = useRef<(() => Promise<void>) | null>(null);
  const syncKick = useRef<() => void>(() => undefined);
  const libraryRef = useRef(library);
  libraryRef.current = library;
  const settingsRef = useRef({ serverUrl: syncServerUrl, apiKey: syncApiKey });
  settingsRef.current = { serverUrl: syncServerUrl, apiKey: syncApiKey };
  const [bookPosts, setBookPosts] = useState<BookPostStatus[] | null>(null);
  const statusBookId = useRef<NoteId | null>(null);
  const [bookPostsToken, setBookPostsToken] = useState(0);
  const [categories, setCategories] = useState<BlogCategory[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [catchUp, setCatchUp] = useState(false);
  const [imageEpoch, setImageEpoch] = useState(0);
  const categoryWait = useRef<{ resolve: (id: number | null) => void } | null>(null);

  const chooseCategory = (list: BlogCategory[]) =>
    new Promise<number | null>((resolve) => {
      categoryWait.current = { resolve };
      setCategories(list);
    });

  const finishCategory = (id: number | null) => {
    categoryWait.current?.resolve(id);
    categoryWait.current = null;
    setCategories(null);
  };

  useEffect(() => {
    const bookId = library.canUseArticleDrawer ? library.activeBookId : null;
    if (bookId == null) {
      statusBookId.current = null;
      setBookPosts(null);
      return;
    }
    const origin = syncServerUrl.trim().replace(/\/+$/, '');
    const apiKey = syncApiKey.trim();
    if (!origin || !apiKey) {
      statusBookId.current = null;
      setBookPosts(null);
      return;
    }
    if (statusBookId.current !== bookId) {
      statusBookId.current = bookId;
      setBookPosts(null);
    }
    let cancelled = false;
    void listBookPosts(origin, apiKey, bookId).then(
      (posts) => {
        if (!cancelled) {
          setBookPosts(posts);
        }
      },
      () => {
        if (!cancelled) {
          setBookPosts(null);
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [library.canUseArticleDrawer, library.activeBookId, bookPostsToken, syncServerUrl, syncApiKey]);

  const publishBase = async (noteId: NoteId) => ({
    noteId,
    store: await createMobileSyncStore(),
    getSettings: () => settingsRef.current,
    persistCurrent: async () => {
      await persistRef.current?.();
    },
  });

  const onPublish = (noteId: NoteId) => {
    void publishBase(noteId)
      .then((base) => publishNote({ ...base, chooseCategory }))
      .then((result) => {
        if (result) {
          setBookPostsToken((token) => token + 1);
          setNotice('已发布');
        }
      })
      .catch((error: unknown) => {
        const code = error instanceof PublishRequestError ? error.code : 'sync_failed';
        setNotice(publishErrorMessage(code));
      });
  };

  const onUnpublish = (noteId: NoteId) => {
    void publishBase(noteId)
      .then((base) => unpublishNote(base))
      .then(() => {
        setBookPostsToken((token) => token + 1);
        setNotice('已撤回');
      })
      .catch(() => setNotice('撤回失败，站点上的文章还在'));
  };

  const onDeleteArticle = (id: NoteId) => {
    const published = bookPosts?.some((post) => post.noteId === id) ?? false;
    if (!published) {
      void library.remove(id);
      return;
    }
    void publishBase(id)
      .then((base) =>
        removeAfterUnpublish({
          ...base,
          removeLocal: async () => {
            await library.remove(id);
          },
        }),
      )
      .then(() => setBookPostsToken((token) => token + 1))
      .catch(() => setNotice('撤回失败，站点上的文章还在'));
  };

  useEffect(() => {
    let handle: { stop: () => void; kick: () => void } | null = null;
    let cancelled = false;
    void (async () => {
      const store = await createMobileSyncStore();
      if (cancelled) {
        return;
      }
      handle = startSilentSync({
        store,
        getSettings: () => settingsRef.current,
        persistCurrent: async () => {
          await persistRef.current?.();
        },
        onRetarget: (from, to) => {
          if (libraryRef.current.activeId === from) {
            libraryRef.current.setActiveId(to);
          }
        },
        onChanged: () => {
          void libraryRef.current.refresh();
          setImageEpoch((value) => value + 1);
        },
        onCatchUp: (active) => {
          setCatchUp(active);
        },
        onCatchUpFailed: () => {
          setNotice('同步未完成，可先编辑本地笔记');
        },
      });
      syncKick.current = handle.kick;
    })();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncKick.current();
      }
    });
    return () => {
      cancelled = true;
      appState.remove();
      handle?.stop();
    };
  }, []);

  const openRename = (item: Note, label: string) => {
    setRename({ id: item.id, title: item.title, label });
  };

  useEffect(() => {
    const onBack = () => {
      if (notice != null) {
        setNotice(null);
        return true;
      }
      if (rename != null) {
        setRename(null);
        return true;
      }
      if (settingsOpen) {
        return false;
      }
      if (library.drawerOpen) {
        library.setDrawerOpen(false);
        return true;
      }
      if (library.overlay === 'editor') {
        void library.backFromEditor();
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
    return () => sub.remove();
  }, [
    notice,
    rename,
    settingsOpen,
    library.drawerOpen,
    library.overlay,
    library.setDrawerOpen,
    library.backFromEditor,
  ]);

  if (!library.ready || !settingsReady) {
    return (
      <SafeAreaView style={[styles.boot, { backgroundColor: colors.bg }]}>
        <StatusBar style={resolved === 'dark' ? 'light' : 'dark'} />
        <ActivityIndicator color={colors.accent} />
      </SafeAreaView>
    );
  }

  const editing = library.overlay === 'editor' && library.activeId != null;

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: colors.bg }]}
      edges={
        editing || settingsOpen
          ? ['top', 'left', 'right', 'bottom']
          : ['top', 'left', 'right']
      }
    >
      <StatusBar style={resolved === 'dark' ? 'light' : 'dark'} />

      {settingsOpen ? (
        <SettingsScreen onBack={() => setSettingsOpen(false)} />
      ) : editing ? (
        <EditorScreen
          key={`${library.activeId}-${library.headingMode}`}
          service={library.service}
          activeId={library.activeId}
          title={library.activeNote?.title ?? '未命名'}
          tags={library.activeNote?.tags ?? []}
          tagCounts={library.tagCounts}
          tagFilter={library.tagFilter}
          onToggleTag={library.toggleTagFilter}
          onChangeTags={(tags) => {
            if (library.activeId == null) {
              return;
            }
            void library.setNoteTags(library.activeId, tags).then(() => syncKick.current());
          }}
          headingMode={library.headingMode}
          snippets={library.snippets}
          canInsertSnippet={library.activeNote?.kind === 'note'}
          showArticleDrawer={library.canUseArticleDrawer}
          bookTitle={library.activeBook?.title ?? '文章'}
          bookNotes={library.bookNotes}
          drawerOpen={library.drawerOpen}
          onOpenDrawer={() => library.setDrawerOpen(true)}
          onCloseDrawer={() => library.setDrawerOpen(false)}
          onSelectArticle={library.openNoteInBook}
          onCreateArticle={() => void library.createNoteAndOpen()}
          onDeleteArticle={onDeleteArticle}
          bookPosts={bookPosts}
          onPublishArticle={onPublish}
          onRepublishArticle={onPublish}
          onUnpublishArticle={onUnpublish}
          onMoveArticle={(id, delta) => {
            if (library.activeBookId == null) {
              return;
            }
            void library.moveNote(library.activeBookId, id, delta);
          }}
          onBack={() => void library.backFromEditor()}
          onSaved={async () => {
            await library.refresh();
            syncKick.current();
          }}
          persistRef={persistRef}
          imageEpoch={imageEpoch}
        />
      ) : (
        <>
          <View style={styles.body}>
            {library.tab === 'random' ? (
              <RandomTab
                snippets={library.visibleSnippets}
                tagFilter={library.tagFilter}
                onToggleTag={library.toggleTagFilter}
                onOpen={library.openSnippet}
                onCreate={() => {
                  void library.createSnippet().then((snippet) => {
                    if (snippet) {
                      library.openSnippet(snippet.id);
                    }
                  });
                }}
                onDelete={(id) => void library.remove(id)}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            ) : (
              <ShelfTab
                shelves={library.shelves}
                books={library.books}
                notes={library.notes}
                onOpenBook={(id) => void library.openBookForEdit(id)}
                onCreateShelf={() => {
                  void library.createShelf().then((shelf) => {
                    if (shelf) {
                      openRename(shelf, '书架名称');
                    }
                  });
                }}
                onCreateBook={(shelfId) => {
                  void library.createBook(shelfId).then((book) => {
                    if (book) {
                      openRename(book, '书名');
                    }
                  });
                }}
                onRename={(item, label) => openRename(item, label)}
                onDelete={(id) => void library.remove(id)}
                onMoveShelf={(id, delta) => void library.moveShelf(id, delta)}
                onMoveBook={(shelfId, id, delta) => void library.moveBook(shelfId, id, delta)}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}
          </View>
          <BottomTabs tab={library.tab} onChange={library.setTab} />
        </>
      )}

      <PromptModal
        visible={rename != null}
        title={rename?.label ?? ''}
        defaultValue={rename?.title ?? ''}
        onCancel={() => setRename(null)}
        onConfirm={(value) => {
          if (!rename) {
            return;
          }
          const id = rename.id;
          setRename(null);
          void library.rename(id, value);
        }}
      />
      <ItemActionSheet />
      <NoticeModal message={notice} onClose={() => setNotice(null)} />
      <Modal visible={catchUp} transparent animationType="fade">
        <View style={styles.catchUpOverlay}>
          <ActivityIndicator color="#ffffff" />
          <Text style={styles.catchUpText}>正在同步</Text>
        </View>
      </Modal>
      <Modal visible={categories != null} transparent animationType="slide" onRequestClose={() => finishCategory(null)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => finishCategory(null)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.panel }]} onPress={(event) => event.stopPropagation()}>
            <Text style={[styles.sheetTitle, { color: colors.ink }]}>选择分类</Text>
            <Text style={[styles.sheetHint, { color: colors.muted }]}>这本书的第一篇公开文章需要一个分类。</Text>
            {categories?.map((category) => (
              <Pressable key={category.id} style={styles.sheetRow} onPress={() => finishCategory(category.id)}>
                <Text style={{ color: colors.ink, fontSize: 16 }}>{category.name}</Text>
              </Pressable>
            ))}
            <Pressable style={styles.sheetRow} onPress={() => finishCategory(null)}>
              <Text style={{ color: colors.muted, fontSize: 16 }}>取消</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

export function App() {
  return (
    <SafeAreaProvider>
      <AppSettingsProvider>
        <AppShell />
      </AppSettingsProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catchUpOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    gap: 12,
  },
  catchUpText: {
    color: '#ffffff',
    fontSize: 16,
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(28, 25, 23, 0.35)',
  },
  sheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 24,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '600',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  sheetHint: {
    fontSize: 13,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 8,
  },
  sheetRow: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
});
