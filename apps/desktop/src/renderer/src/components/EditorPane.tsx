import type { RefObject } from 'react';
import type { NoteId } from '@umean-note/shared';
import type { Section } from '../types';

type EditorPaneProps = {
  section: Section;
  activeId: NoteId | null;
  sidebarCollapsed: boolean;
  sidebarShortcut: string;
  hostRef: RefObject<HTMLDivElement | null>;
  onShowSidebar: () => void;
};

export function EditorPane({
  section,
  activeId,
  sidebarCollapsed,
  sidebarShortcut,
  hostRef,
  onShowSidebar,
}: EditorPaneProps) {
  return (
    <>
      {sidebarCollapsed ? (
        <div className="editor-chrome">
          <button
            type="button"
            className="sidebar-show"
            aria-label="显示列表"
            title={`显示列表 (${sidebarShortcut})`}
            onClick={onShowSidebar}
          >
            ›
          </button>
        </div>
      ) : null}
      <div className={activeId ? 'editor-scroll' : 'editor-scroll is-empty'}>
        <div ref={hostRef} className="umean-editor editor-host" />
      </div>
      {activeId ? null : (
        <div className="empty-pane">
          {section === 'snippets' ? '新建一条随记开始写' : '在这本书里新建一篇笔记'}
        </div>
      )}
    </>
  );
}
