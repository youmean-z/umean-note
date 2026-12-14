import { useMemo, useState } from 'react';
import {
  filterNotesByQuery,
  noteEditedSincePublish,
  type BookPostStatus,
  type Note,
  type NoteId,
} from '@umean-note/shared';
import type { Section } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { ContextMenu, type ContextMenuItem } from './ContextMenu';

type SidebarProps = {
  section: Section;
  collapsed: boolean;
  items: Note[];
  allItems: Note[];
  activeId: NoteId | null;
  bookTitle: string | null;
  tagFilter: string | null;
  onToggleTag: (tag: string) => void;
  onCreate: () => void;
  onSelect: (id: NoteId) => void;
  onRemove: (id: NoteId) => void;
  onMove?: (id: NoteId, delta: -1 | 1) => void;
  onOpenCited: (noteId: NoteId) => void;
  onBack?: () => void;
  /** Null until this book's publish status has loaded. */
  bookPosts?: BookPostStatus[] | null;
  onPublish?: (id: NoteId) => void;
  onRepublish?: (id: NoteId) => void;
  onUnpublish?: (id: NoteId) => void;
};

type MenuState = {
  x: number;
  y: number;
  item: Note;
};

function TagChips({
  tags,
  selected,
  collapsed,
  onToggle,
}: {
  tags: string[];
  selected: string | null;
  collapsed: boolean;
  onToggle: (tag: string) => void;
}) {
  if (tags.length === 0) {
    return null;
  }
  return (
    <span className="note-tags">
      {tags.map((tag) => (
        <button
          key={tag}
          type="button"
          className={selected === tag ? 'note-tag is-on' : 'note-tag'}
          tabIndex={collapsed ? -1 : 0}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(tag);
          }}
        >
          {tag}
        </button>
      ))}
    </span>
  );
}

function publishLabel(item: Note, posts: BookPostStatus[] | null): string | null {
  if (item.kind !== 'note' || posts == null) {
    return null;
  }
  const snapshot = posts.find((post) => post.noteId === item.id);
  if (!snapshot) {
    return null;
  }
  return noteEditedSincePublish(item.updatedAt, snapshot.updatedAt) ? '已发布 · 有修改' : '已发布';
}

function removeCopy(item: Note, published: boolean): { title: string; message: string } {
  if (item.kind === 'snippet') {
    return {
      title: '删除随记？',
      message: `确定删除「${item.title}」？已写入文章的内容不会被撤回。`,
    };
  }
  if (published) {
    return {
      title: '删除笔记？',
      message: `确定删除「${item.title}」？公开文章会同时从站点撤回。`,
    };
  }
  return {
    title: '删除笔记？',
    message: `确定删除「${item.title}」？此操作无法撤销。`,
  };
}

export function Sidebar({
  section,
  collapsed,
  items,
  allItems,
  activeId,
  bookTitle,
  tagFilter,
  onToggleTag,
  onCreate,
  onSelect,
  onRemove,
  onMove,
  onOpenCited,
  onBack,
  bookPosts = null,
  onPublish,
  onRepublish,
  onUnpublish,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [pending, setPending] = useState<Note | null>(null);
  const filtered = useMemo(() => filterNotesByQuery(items, query), [items, query]);
  const emptyLabel = tagFilter
    ? '没有这个标签的笔记'
    : section === 'snippets'
      ? '还没有随记'
      : '这本书还没有笔记';
  const noMatchLabel = section === 'snippets' ? '没有匹配的随记' : '没有匹配的笔记';
  const canReorder = section === 'library' && typeof onMove === 'function';
  const snapshot = menu && menu.item.kind === 'note' && bookPosts
    ? bookPosts.find((post) => post.noteId === menu.item.id)
    : undefined;
  const publishItems: ContextMenuItem[] = !menu || menu.item.kind !== 'note' || bookPosts == null
    ? []
    : snapshot
      ? [
          ...(noteEditedSincePublish(menu.item.updatedAt, snapshot.updatedAt)
            ? [{
                id: 'republish',
                label: '更新发布',
                onSelect: () => onRepublish?.(menu.item.id),
              }]
            : []),
          {
            id: 'unpublish',
            label: '撤回发布',
            onSelect: () => onUnpublish?.(menu.item.id),
          },
        ]
      : [{
          id: 'publish',
          label: '发布',
          onSelect: () => onPublish?.(menu.item.id),
        }];

  const menuItems: ContextMenuItem[] = menu
    ? [
        ...(canReorder
          ? [
              {
                id: 'move-up',
                label: '上移',
                onSelect: () => onMove?.(menu.item.id, -1),
              },
              {
                id: 'move-down',
                label: '下移',
                onSelect: () => onMove?.(menu.item.id, 1),
              },
            ]
          : []),
        ...publishItems,
        {
          id: 'delete',
          label: '删除',
          danger: true,
          onSelect: () => setPending(menu.item),
        },
      ]
    : [];

  return (
    <aside className="sidebar" aria-hidden={collapsed}>
      <div className="sidebar-header">
        <div className="sidebar-heading">
          {section === 'library' && onBack ? (
            <button
              type="button"
              className="sidebar-back"
              tabIndex={collapsed ? -1 : 0}
              title="返回书架"
              onClick={onBack}
            >
              ←
            </button>
          ) : null}
          <h1>{section === 'snippets' ? '随记' : (bookTitle ?? '笔记')}</h1>
        </div>
        <div className="sidebar-actions">
          <button
            type="button"
            className="btn"
            tabIndex={collapsed ? -1 : 0}
            onClick={onCreate}
          >
            新建
          </button>
        </div>
      </div>
      <div className="sidebar-search">
        <input
          className="search-input"
          type="search"
          value={query}
          placeholder="搜索标题或正文…"
          tabIndex={collapsed ? -1 : 0}
          onChange={(event) => setQuery(event.target.value)}
        />
        {tagFilter ? (
          <button
            type="button"
            className="tag-filter"
            tabIndex={collapsed ? -1 : 0}
            onClick={() => onToggleTag(tagFilter)}
          >
            标签：{tagFilter} ×
          </button>
        ) : null}
      </div>
      <ul className="note-list">
        {items.length === 0 ? <li className="list-empty">{emptyLabel}</li> : null}
        {items.length > 0 && filtered.length === 0 ? (
          <li className="list-empty">{noMatchLabel}</li>
        ) : null}
        {filtered.map((item) => {
          const active = item.id === activeId;
          const published = publishLabel(item, bookPosts);
          return (
            <li key={item.id}>
              <div
                className={active ? 'note-row active' : 'note-row'}
                role="button"
                tabIndex={collapsed ? -1 : 0}
                onClick={() => onSelect(item.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(item.id);
                  }
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  setMenu({ x: event.clientX, y: event.clientY, item });
                }}
              >
                <span className="note-title">{item.title}</span>
                {item.kind === 'snippet' ? (
                  <span className="note-meta">
                    {item.citedIn.length === 0 ? (
                      '尚未写入文章'
                    ) : (
                      item.citedIn.map((noteId, index) => {
                        const article = allItems.find((entry) => entry.id === noteId);
                        return (
                          <span key={noteId}>
                            {index > 0 ? ' · ' : null}
                            {article ? (
                              <button
                                type="button"
                                className="cite-inline"
                                tabIndex={collapsed ? -1 : 0}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onOpenCited(article.id);
                                }}
                              >
                                已写入：{article.title}
                              </button>
                            ) : (
                              '原文章已删除'
                            )}
                          </span>
                        );
                      })
                    )}
                  </span>
                ) : (
                  <span className="note-meta">
                    {new Date(item.updatedAt).toLocaleString()}
                    {published ? <span className="note-publish"> · {published}</span> : null}
                  </span>
                )}
                <TagChips tags={item.tags} selected={tagFilter} collapsed={collapsed} onToggle={onToggleTag} />
              </div>
            </li>
          );
        })}
      </ul>

      {menu ? (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={menuItems}
          onClose={() => setMenu(null)}
        />
      ) : null}

      {pending ? (
        <ConfirmDialog
          title={removeCopy(pending, bookPosts?.some((post) => post.noteId === pending.id) ?? false).title}
          message={removeCopy(pending, bookPosts?.some((post) => post.noteId === pending.id) ?? false).message}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            const id = pending.id;
            setPending(null);
            onRemove(id);
          }}
        />
      ) : null}
    </aside>
  );
}
