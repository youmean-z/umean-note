import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { Note, NoteId } from '@umean-note/shared';
import { PromptModal } from './src/components/PromptModal';
import { useMobileLibrary } from './src/hooks/useMobileLibrary';
import { BooksScreen } from './src/screens/BooksScreen';
import { EditorScreen } from './src/screens/EditorScreen';
import { NotesScreen } from './src/screens/NotesScreen';
import { ShelvesScreen } from './src/screens/ShelvesScreen';
import { SnippetsScreen } from './src/screens/SnippetsScreen';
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

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />

        {library.screen === 'shelves' ? (
          <ShelvesScreen
            shelves={library.shelves}
            onOpenShelf={library.openShelf}
            onOpenSnippets={library.openSnippets}
            onCreate={() => {
              void library.createShelf().then((shelf) => {
                if (shelf) {
                  openRename(shelf, '书架名称');
                }
              });
            }}
            onRename={(item) => openRename(item, '书架名称')}
            onDelete={(id) => void library.remove(id)}
            onMove={(id, delta) => void library.moveShelf(id, delta)}
          />
        ) : null}

        {library.screen === 'books' && library.activeShelfId ? (
          <BooksScreen
            shelfTitle={library.activeShelf?.title ?? '书架'}
            books={library.shelfBooks}
            noteCount={(bookId) =>
              library.items.filter((item) => item.kind === 'note' && item.parentId === bookId)
                .length
            }
            onBack={library.backFromBooks}
            onOpenBook={library.openBook}
            onCreate={() => {
              void library.createBook(library.activeShelfId!).then((book) => {
                if (book) {
                  openRename(book, '书名');
                }
              });
            }}
            onRename={(item) => openRename(item, '书名')}
            onDelete={(id) => void library.remove(id)}
            onMove={(id, delta) =>
              void library.moveBook(library.activeShelfId!, id, delta)
            }
          />
        ) : null}

        {library.screen === 'notes' && library.activeBookId ? (
          <NotesScreen
            bookTitle={library.activeBook?.title ?? '笔记'}
            notes={library.bookNotes}
            onBack={library.backFromNotes}
            onOpenNote={library.openNote}
            onCreate={() => {
              void library.createNote(library.activeBookId!).then((note) => {
                if (note) {
                  library.openNote(note.id);
                }
              });
            }}
            onRename={(item) => openRename(item, '笔记标题')}
            onDelete={(id) => void library.remove(id)}
            onMove={(id, delta) =>
              void library.moveNote(library.activeBookId!, id, delta)
            }
          />
        ) : null}

        {library.screen === 'snippets' ? (
          <SnippetsScreen
            snippets={library.snippets}
            onBack={library.backFromSnippets}
            onOpen={library.openNote}
            onCreate={() => {
              void library.createSnippet().then((snippet) => {
                if (snippet) {
                  library.openNote(snippet.id);
                }
              });
            }}
            onRename={(item) => openRename(item, '随记名称')}
            onDelete={(id) => void library.remove(id)}
          />
        ) : null}

        {library.screen === 'editor' && library.activeId ? (
          <EditorScreen
            key={`${library.activeId}-${library.headingMode}`}
            service={library.service}
            activeId={library.activeId}
            title={library.activeNote?.title ?? '未命名'}
            headingMode={library.headingMode}
            snippets={library.snippets}
            canInsertSnippet={library.activeNote?.kind === 'note'}
            onBack={() => void library.backFromEditor()}
            onSaved={() => library.refresh()}
            onInsertSnippet={library.insertSnippetIntoActiveNote}
          />
        ) : null}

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
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
});
