import { useEffect, useState, useRef } from 'react';
import { ActivityIndicator, AppState, BackHandler, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { Note, NoteId } from '@umean-note/shared';
import { startSilentSync } from '@umean-note/shared';
import { BottomTabs } from './src/components/BottomTabs';
import { ItemActionSheet } from './src/components/ItemActionSheet';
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
          onDeleteArticle={(id) => void library.remove(id)}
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
});
