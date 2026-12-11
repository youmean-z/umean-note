import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { Note, NoteId } from '@umean-note/shared';
import { BottomTabs } from './src/components/BottomTabs';
import { ItemActionSheet } from './src/components/ItemActionSheet';
import { PromptModal } from './src/components/PromptModal';
import { useMobileLibrary } from './src/hooks/useMobileLibrary';
import { EditorScreen } from './src/screens/EditorScreen';
import { RandomTab } from './src/screens/RandomTab';
import { ShelfTab } from './src/screens/ShelfTab';
import { colors } from './src/theme';

type RenameState = {
  id: NoteId;
  title: string;
  label: string;
};

export function App() {
  const library = useMobileLibrary();
  const [rename, setRename] = useState<RenameState | null>(null);

  const openRename = (item: Note, label: string) => {
    setRename({ id: item.id, title: item.title, label });
  };

  if (!library.ready) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.boot}>
          <StatusBar style="dark" />
          <ActivityIndicator color={colors.accent} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  const editing = library.overlay === 'editor' && library.activeId != null;

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={styles.root}
        edges={editing ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}
      >
        <StatusBar style="dark" />

        {editing ? (
          <EditorScreen
            key={`${library.activeId}-${library.headingMode}`}
            service={library.service}
            activeId={library.activeId}
            title={library.activeNote?.title ?? '未命名'}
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
            onBack={() => void library.backFromEditor()}
            onSaved={() => library.refresh()}
          />
        ) : (
          <>
            <View style={styles.body}>
              {library.tab === 'random' ? (
                <RandomTab
                  snippets={library.snippets}
                  onOpen={library.openSnippet}
                  onCreate={() => {
                    void library.createSnippet().then((snippet) => {
                      if (snippet) {
                        library.openSnippet(snippet.id);
                      }
                    });
                  }}
                  onRename={(item) => openRename(item, '随记名称')}
                  onDelete={(id) => void library.remove(id)}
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
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  body: {
    flex: 1,
  },
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
});
