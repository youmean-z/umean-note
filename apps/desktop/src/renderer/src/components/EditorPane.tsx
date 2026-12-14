import type { RefObject } from 'react';
import type { NoteId, TagCount } from '@umean-note/shared';
import type { Section } from '../types';
import { TagField } from './TagField';

type EditorPaneProps = {
  section: Section;
  activeId: NoteId | null;
  tags: string[];
  tagCounts: TagCount[];
  readOnly: boolean;
  sidebarCollapsed: boolean;
  sidebarShortcut: string;
  hostRef: RefObject<HTMLDivElement | null>;
  onShowSidebar: () => void;
  onChangeTags: (tags: string[]) => void;
};

export function EditorPane({
  section,
  activeId,
  tags,
  tagCounts,
  readOnly,
  sidebarCollapsed,
  sidebarShortcut,
  hostRef,
  onShowSidebar,
  onChangeTags,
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
        <div className="editor-sheet">
          {activeId ? (
            <div className="editor-tags">
              <TagField
                tags={tags}
                counts={tagCounts}
                readOnly={readOnly}
                onChange={onChangeTags}
              />
            </div>
          ) : null}
          <div ref={hostRef} className="umean-editor editor-host" />
        </div>
      </div>
      {activeId ? null : (
        <div className="empty-pane">
          {section === 'snippets' ? '新建一条随记开始写' : '在这本书里新建一篇笔记'}
        </div>
      )}
    </>
  );
}
