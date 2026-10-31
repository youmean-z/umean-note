import { useEffect, useMemo, useRef, useState } from 'react';
import { filterNotesByQuery, type Note, type NoteId } from '@umean-note/shared';

type InsertPickerProps = {
  snippets: Note[];
  onPick: (snippetId: NoteId) => void;
  onClose: () => void;
};

export function InsertPicker({ snippets, onPick, onClose }: InsertPickerProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const filtered = useMemo(() => filterNotesByQuery(snippets, query), [snippets, query]);
  const cancelIndex = filtered.length;
  const totalCount = filtered.length + 1;
  const filteredRef = useRef(filtered);
  const activeIndexRef = useRef(activeIndex);
  const totalCountRef = useRef(totalCount);
  const onPickRef = useRef(onPick);
  const onCloseRef = useRef(onClose);

  filteredRef.current = filtered;
  activeIndexRef.current = activeIndex;
  totalCountRef.current = totalCount;
  onPickRef.current = onPick;
  onCloseRef.current = onClose;

  useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    setActiveIndex((index) => Math.min(index, Math.max(0, totalCount - 1)));
  }, [totalCount]);

  useEffect(() => {
    if (activeIndex === cancelIndex) {
      cancelRef.current?.scrollIntoView({ block: 'nearest' });
      return;
    }
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, cancelIndex, filtered]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) {
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      const total = totalCountRef.current;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        event.stopPropagation();
        setActiveIndex((index) => (index + 1) % total);
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        event.stopPropagation();
        setActiveIndex((index) => (index - 1 + total) % total);
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        event.stopPropagation();
        const list = filteredRef.current;
        const index = Math.min(activeIndexRef.current, total - 1);
        if (index >= list.length) {
          onCloseRef.current();
          return;
        }
        const item = list[index];
        if (item) {
          onPickRef.current(item.id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-labelledby="insert-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="insert-title">插入哪条随记？</h2>
        <p className="modal-hint">↑↓ 选择，Enter 确认，Esc 取消</p>
        <input
          ref={inputRef}
          className="search-input"
          type="search"
          value={query}
          placeholder="搜索标题或正文…"
          onChange={(event) => setQuery(event.target.value)}
        />
        <div
          className="picker-list"
          role="listbox"
          aria-activedescendant={
            activeIndex === cancelIndex
              ? 'insert-cancel'
              : filtered[activeIndex]
                ? `snippet-${filtered[activeIndex].id}`
                : undefined
          }
        >
          {filtered.map((snippet, index) => (
            <button
              key={snippet.id}
              id={`snippet-${snippet.id}`}
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              ref={(node) => {
                itemRefs.current[index] = node;
              }}
              className={index === activeIndex ? 'picker-item active' : 'picker-item'}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => onPick(snippet.id)}
            >
              {snippet.title}
            </button>
          ))}
        </div>
        {snippets.length === 0 ? (
          <p className="modal-hint">还没有随记。先到「随记」里新建一条。</p>
        ) : null}
        {snippets.length > 0 && filtered.length === 0 ? (
          <p className="modal-hint">没有匹配的随记。</p>
        ) : null}
        <button
          id="insert-cancel"
          ref={cancelRef}
          type="button"
          role="option"
          aria-selected={activeIndex === cancelIndex}
          className={activeIndex === cancelIndex ? 'btn-ghost active' : 'btn-ghost'}
          onMouseEnter={() => setActiveIndex(cancelIndex)}
          onClick={onClose}
        >
          取消
        </button>
      </div>
    </div>
  );
}
