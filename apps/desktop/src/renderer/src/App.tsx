import { useEffect, useMemo, useRef, useState } from 'react';
import 'umean/styles/rich.css';
import { CategoryDialog, NoticeDialog } from './components/CategoryDialog';
import { ActivityBar } from './components/ActivityBar';
import { AiPanel } from './components/AiPanel';
import { Bookshelf } from './components/Bookshelf';
import { EditorPane } from './components/EditorPane';
import { InsertPicker } from './components/InsertPicker';
import { LayoutChrome } from './components/LayoutChrome';
import { PromptHost } from './components/PromptHost';
import { Sidebar } from './components/Sidebar';
import { SyncSettingsModal } from './components/SyncSettingsModal';
import { useAiPanelCollapsed } from './hooks/useAiPanelCollapsed';
import { useAppTheme } from './hooks/useAppTheme';
import { useLayoutMode } from './hooks/useLayoutMode';
import { useLibrary } from './hooks/useLibrary';
import { useNoteEditor } from './hooks/useNoteEditor';
import { useSidebarCollapsed } from './hooks/useSidebarCollapsed';
import {
  codeBlockLanguagesForEditor,
  listBookPosts,
  publishErrorMessage,
  publishNote,
  PublishRequestError,
  removeAfterUnpublish,
  startSilentSync,
  unpublishNote,
  type BlogCategory,
  type BookPostStatus,
  type CodeHighlightSettings,
  type NoteId,
} from '@umean-note/shared';
import { createDesktopSyncStore } from './lib/desktopSyncStore';
import { readCodeHighlightSettings } from './lib/codeHighlightSettings';
import { readReadOnly, writeReadOnly } from './lib/readOnlySettings';
import { readSyncSettings } from './lib/syncSettings';
import type { EditorBridge } from './types';

const idleEditor: EditorBridge = {
  persistCurrent: async () => undefined,
  cancelPendingSave: () => undefined,
};

export function App() {
  const editorBridge = useRef<EditorBridge>(idleEditor);
  const theme = useAppTheme();
  const sidebar = useSidebarCollapsed();
  const [syncSettingsOpen, setSyncSettingsOpen] = useState(false);
  const [codeHighlight, setCodeHighlight] = useState<CodeHighlightSettings>(
    () => readCodeHighlightSettings(),
  );
  const [readOnly, setReadOnly] = useState(() => readReadOnly());
  const library = useLibrary(editorBridge);
  const layout = useLayoutMode(library.workspace);
  const aiPanel = useAiPanelCollapsed(library.workspace && layout.mode === 'normal');
  const syncKick = useRef<() => void>(() => undefined);
  const libraryRef = useRef(library);
  libraryRef.current = library;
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
    const bookId = library.section === 'library' ? library.activeBookId : null;
    if (bookId == null) {
      statusBookId.current = null;
      setBookPosts(null);
      return;
    }
    const settings = readSyncSettings();
    const origin = settings.serverUrl.trim().replace(/\/+$/, '');
    const apiKey = settings.apiKey.trim();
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
  }, [library.section, library.activeBookId, bookPostsToken]);

  const publishActions = (noteId: NoteId) => {
    const store = createDesktopSyncStore();
    if (!store) {
      setNotice(publishErrorMessage('unconfigured'));
      return null;
    }
    return {
      store,
      getSettings: () => readSyncSettings(),
      persistCurrent: () => editorBridge.current.persistCurrent(),
      noteId,
    };
  };

  const onPublish = (noteId: NoteId) => {
    const base = publishActions(noteId);
    if (!base) {
      return;
    }
    void publishNote({ ...base, chooseCategory })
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
    const base = publishActions(noteId);
    if (!base) {
      return;
    }
    void unpublishNote(base)
      .then(() => {
        setBookPostsToken((token) => token + 1);
        setNotice('已撤回');
      })
      .catch(() => setNotice('撤回失败，站点上的文章还在'));
  };

  const onRemove = (id: NoteId) => {
    const published = bookPosts?.some((post) => post.noteId === id) ?? false;
    if (!published) {
      void library.onRemove(id);
      return;
    }
    const base = publishActions(id);
    if (!base) {
      setNotice('撤回失败，站点上的文章还在');
      return;
    }
    void removeAfterUnpublish({
      ...base,
      removeLocal: () => library.onRemove(id),
    })
      .then(() => setBookPostsToken((token) => token + 1))
      .catch(() => setNotice('撤回失败，站点上的文章还在'));
  };

  const codeBlockLanguages = useMemo(
    () => codeBlockLanguagesForEditor(codeHighlight),
    [codeHighlight],
  );

  const editor = useNoteEditor({
    service: library.service,
    activeId: library.activeId,
    setActiveId: library.setActiveId,
    ready: library.ready,
    workspace: library.workspace,
    headingMode: library.headingMode,
    codeBlockLanguages,
    readOnly,
    imageEpoch,
    onSaved: async () => {
      await library.refresh();
      syncKick.current();
    },
    onRequestInsertSnippet: library.openInsertPicker,
  });
  editorBridge.current = {
    persistCurrent: editor.persistCurrent,
    cancelPendingSave: editor.cancelPendingSave,
  };

  useEffect(() => {
    const store = createDesktopSyncStore();
    if (!store) {
      return;
    }
    const handle = startSilentSync({
      store,
      getSettings: () => readSyncSettings(),
      persistCurrent: () => editorBridge.current.persistCurrent(),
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
    const onFocus = () => handle.kick();
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      handle.stop();
    };
  }, []);

  const mode = layout.mode;
  const showActivity = mode === 'normal';
  const showSidebar = library.workspace && mode === 'normal';
  const showAi =
    library.workspace && (mode === 'split' || (mode === 'normal' && !aiPanel.collapsed));

  const shellClass = [
    'shell',
    library.workspace ? '' : 'library-home',
    mode === 'focus' ? 'layout-focus' : '',
    mode === 'split' ? 'layout-split' : '',
    showSidebar && sidebar.collapsed ? 'sidebar-collapsed' : '',
    library.workspace && mode === 'normal' && aiPanel.collapsed
      ? 'ai-collapsed'
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const rootClass = ['app-root', mode !== 'normal' ? `layout-${mode}` : '']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClass}>
      {showActivity ? (
        <ActivityBar
          section={library.section}
          workspace={library.workspace}
          layoutMode={mode}
          sidebarCollapsed={sidebar.collapsed}
          sidebarShortcut={sidebar.shortcut}
          aiPanelCollapsed={aiPanel.collapsed}
          aiPanelShortcut={aiPanel.shortcut}
          focusShortcut={layout.focusShortcut}
          splitShortcut={layout.splitShortcut}
          themePref={theme.pref}
          onSwitchSection={library.switchSection}
          onToggleSidebar={sidebar.toggle}
          onToggleAiPanel={aiPanel.toggle}
          onToggleSplit={layout.toggleSplit}
          onToggleFocus={layout.toggleFocus}
          onCycleTheme={theme.cycle}
          onOpenSettings={() => setSyncSettingsOpen(true)}
          readOnly={readOnly}
          onToggleReadOnly={() => {
            setReadOnly((prev) => {
              const next = !prev;
              writeReadOnly(next);
              return next;
            });
          }}
        />
      ) : null}

      <div className={shellClass}>
        {showSidebar ? (
          <Sidebar
            section={library.section}
            collapsed={sidebar.collapsed}
            items={library.sidebarItems}
            allItems={library.items}
            activeId={library.activeId}
            bookTitle={library.activeBook?.title ?? null}
            tagFilter={library.tagFilter}
            onToggleTag={library.toggleTagFilter}
            onCreate={() =>
              void (library.section === 'snippets' ? library.onCreateSnippet() : library.onCreateNote())
            }
            onSelect={library.selectItem}
            onRemove={onRemove}
            bookPosts={library.section === 'library' ? bookPosts : null}
            onPublish={onPublish}
            onRepublish={onPublish}
            onUnpublish={onUnpublish}
            onMove={
              library.section === 'library'
                ? (id, delta) => void library.onMoveNote(id, delta)
                : undefined
            }
            onOpenCited={library.openCitedNote}
            onBack={library.section === 'library' ? library.backToShelves : undefined}
          />
        ) : null}

        <main className="editor-pane">
          {library.workspace ? (
            <EditorPane
              section={library.section}
              activeId={library.activeId}
              tags={library.items.find((item) => item.id === library.activeId)?.tags ?? []}
              tagCounts={library.tagCounts}
              readOnly={readOnly}
              sidebarCollapsed={mode === 'normal' && sidebar.collapsed}
              sidebarShortcut={sidebar.shortcut}
              hostRef={editor.hostRef}
              onShowSidebar={sidebar.toggle}
              onChangeTags={(tags) => {
                if (library.activeId == null) {
                  return;
                }
                void library.setNoteTags(library.activeId, tags).then(() => syncKick.current());
              }}
            />
          ) : (
            <Bookshelf
              shelves={library.shelves}
              books={library.books}
              notes={library.notes}
              onCreateShelf={() => void library.onCreateShelf()}
              onCreateBook={(shelfId) => void library.onCreateBook(shelfId)}
              onRename={(id, current, label) => void library.onRename(id, current, label)}
              onRemove={(id) => void library.onRemove(id)}
              onMoveShelf={(id, delta) => void library.onMoveShelf(id, delta)}
              onMoveBook={(shelfId, id, delta) => void library.onMoveBook(shelfId, id, delta)}
              onOpenBook={library.openBook}
            />
          )}
        </main>

        {showAi ? (
          <AiPanel
            collapsed={false}
            shortcut={mode === 'split' ? layout.splitShortcut : aiPanel.shortcut}
            onToggle={mode === 'split' ? layout.exitToNormal : aiPanel.close}
            focusShortcut={mode === 'split' ? layout.focusShortcut : undefined}
            onEnterFocus={mode === 'split' ? layout.enterFocus : undefined}
            onEnterSplit={mode === 'normal' ? layout.enterSplit : undefined}
            splitShortcut={mode === 'normal' ? layout.splitShortcut : undefined}
          />
        ) : null}
      </div>

      <LayoutChrome
        mode={mode}
        focusShortcut={layout.focusShortcut}
        splitShortcut={layout.splitShortcut}
        onExit={layout.exitToNormal}
        onEnterSplit={layout.enterSplit}
      />

      {library.insertPickerOpen ? (
        <InsertPicker
          snippets={library.snippets}
          onPick={(snippetId) => {
            void editor.insertSnippet(snippetId).then((ok) => {
              if (ok) {
                library.closeInsertPicker();
              }
            });
          }}
          onClose={() => {
            library.closeInsertPicker();
            editor.restoreInsertCaret();
          }}
        />
      ) : null}

      {syncSettingsOpen ? (
        <SyncSettingsModal
          onClose={() => setSyncSettingsOpen(false)}
          onCodeHighlightChange={setCodeHighlight}
        />
      ) : null}

      {categories ? (
        <CategoryDialog
          categories={categories}
          onSelect={(id) => finishCategory(id)}
          onCancel={() => finishCategory(null)}
        />
      ) : null}
      {notice ? <NoticeDialog message={notice} onClose={() => setNotice(null)} /> : null}

      {catchUp ? (
        <div className="sync-catchup-overlay" role="status" aria-live="polite">
          <div className="sync-catchup-card">正在同步</div>
        </div>
      ) : null}

      <PromptHost />
    </div>
  );
}
