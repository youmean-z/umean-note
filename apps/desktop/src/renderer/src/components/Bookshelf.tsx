import { useState } from 'react';
import { sortByOrder, type Note, type NoteId } from '@umean-note/shared';
import { ConfirmDialog } from './ConfirmDialog';
import { ContextMenu, type ContextMenuItem } from './ContextMenu';

type BookshelfProps = {
  shelves: Note[];
  books: Note[];
  notes: Note[];
  onCreateShelf: () => void;
  onCreateBook: (shelfId: NoteId) => void;
  onRename: (id: NoteId, current: string, label: string) => void;
  onRemove: (id: NoteId) => void;
  onMoveShelf: (id: NoteId, delta: -1 | 1) => void;
  onMoveBook: (shelfId: NoteId, id: NoteId, delta: -1 | 1) => void;
  onOpenBook: (bookId: NoteId) => void;
};

type MenuState = {
  x: number;
  y: number;
  target: Note;
};

type PendingRemove = {
  item: Note;
  title: string;
  message: string;
};

function removeCopy(item: Note): PendingRemove {
  if (item.kind === 'shelf') {
    return {
      item,
      title: '删除书架？',
      message: `确定删除「${item.title}」？其中的书和笔记也会一并删除。`,
    };
  }
  return {
    item,
    title: '删除书？',
    message: `确定删除「${item.title}」？其中的笔记也会一并删除。`,
  };
}

export function Bookshelf({
  shelves,
  books,
  notes,
  onCreateShelf,
  onCreateBook,
  onRename,
  onRemove,
  onMoveShelf,
  onMoveBook,
  onOpenBook,
}: BookshelfProps) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [pending, setPending] = useState<PendingRemove | null>(null);

  const menuItems: ContextMenuItem[] = menu
    ? menu.target.kind === 'shelf'
      ? [
          {
            id: 'rename',
            label: '重命名',
            onSelect: () => onRename(menu.target.id, menu.target.title, '书架名称'),
          },
          {
            id: 'move-up',
            label: '上移',
            onSelect: () => onMoveShelf(menu.target.id, -1),
          },
          {
            id: 'move-down',
            label: '下移',
            onSelect: () => onMoveShelf(menu.target.id, 1),
          },
          {
            id: 'create-book',
            label: '放一本新书',
            onSelect: () => onCreateBook(menu.target.id),
          },
          {
            id: 'delete',
            label: '删除书架',
            danger: true,
            onSelect: () => setPending(removeCopy(menu.target)),
          },
        ]
      : [
          {
            id: 'rename',
            label: '重命名',
            onSelect: () => onRename(menu.target.id, menu.target.title, '书名'),
          },
          {
            id: 'move-up',
            label: '上移',
            onSelect: () => {
              if (menu.target.parentId != null) {
                onMoveBook(menu.target.parentId, menu.target.id, -1);
              }
            },
          },
          {
            id: 'move-down',
            label: '下移',
            onSelect: () => {
              if (menu.target.parentId != null) {
                onMoveBook(menu.target.parentId, menu.target.id, 1);
              }
            },
          },
          {
            id: 'delete',
            label: '删除',
            danger: true,
            onSelect: () => setPending(removeCopy(menu.target)),
          },
        ]
    : [];

  return (
    <div className="bookshelf">
      <div className="bookshelf-toolbar">
        <h1 className="bookshelf-title">书架</h1>
        <button type="button" className="btn" onClick={onCreateShelf}>
          新建书架
        </button>
      </div>
      {shelves.map((shelf) => {
        const shelfBooks = sortByOrder(
          books.filter((book) => book.parentId === shelf.id),
          shelf.childOrder,
        );
        return (
          <section
            key={shelf.id}
            className="shelf"
            onContextMenu={(event) => {
              if ((event.target as HTMLElement).closest('.book-card')) {
                return;
              }
              event.preventDefault();
              setMenu({ x: event.clientX, y: event.clientY, target: shelf });
            }}
          >
            <div className="shelf-head">
              <h2>{shelf.title}</h2>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => onCreateBook(shelf.id)}
              >
                放一本新书
              </button>
            </div>
            <ul className="book-row">
              {shelfBooks.length === 0 ? (
                <li className="book-empty">这层还没有书 · 右键书架可管理</li>
              ) : (
                shelfBooks.map((book) => {
                  const count = notes.filter((note) => note.parentId === book.id).length;
                  return (
                    <li key={book.id}>
                      <button
                        type="button"
                        className="book-card"
                        onClick={() => onOpenBook(book.id)}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          setMenu({
                            x: event.clientX,
                            y: event.clientY,
                            target: book,
                          });
                        }}
                      >
                        <span className="book-spine" />
                        <span className="book-title">{book.title}</span>
                        <span className="book-count">{count} 篇笔记</span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </section>
        );
      })}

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
          title={pending.title}
          message={pending.message}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            const id = pending.item.id;
            setPending(null);
            onRemove(id);
          }}
        />
      ) : null}
    </div>
  );
}
