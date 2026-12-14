import { useMemo, useState } from 'react';
import { normalizeTags, suggestTags, type TagCount } from '@umean-note/shared';

type TagFieldProps = {
  tags: string[];
  counts: TagCount[];
  readOnly: boolean;
  onChange: (tags: string[]) => void;
};

export function TagField({ tags, counts, readOnly, onChange }: TagFieldProps) {
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const matches = useMemo(
    () => suggestTags(counts, draft).filter((tag) => !tags.includes(tag)),
    [counts, draft, tags],
  );

  const commit = (raw: string) => {
    const next = normalizeTags([...tags, raw]);
    if (next.length !== tags.length || next.some((tag, index) => tag !== tags[index])) {
      onChange(next);
    }
    setDraft('');
  };

  if (readOnly && tags.length === 0) {
    return null;
  }

  return (
    <div className="tag-field">
      <div className="tag-row">
        {tags.map((tag) => (
          <span key={tag} className="tag-chip">
            {tag}
            {readOnly ? null : (
              <button
                type="button"
                className="tag-chip-remove"
                aria-label={`移除标签 ${tag}`}
                onClick={() => onChange(tags.filter((item) => item !== tag))}
              >
                ×
              </button>
            )}
          </span>
        ))}
        {readOnly ? null : (
          <input
            className="tag-input"
            type="text"
            value={draft}
            placeholder="添加标签"
            aria-label="添加标签"
            onFocus={() => setOpen(true)}
            onChange={(event) => {
              setDraft(event.target.value);
              setOpen(true);
            }}
            onBlur={() => {
              window.setTimeout(() => setOpen(false), 120);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                if (draft.trim()) {
                  commit(draft);
                }
              } else if (event.key === 'Backspace' && draft === '' && tags.length > 0) {
                onChange(tags.slice(0, -1));
              } else if (event.key === 'Escape') {
                setOpen(false);
              }
            }}
          />
        )}
      </div>
      {!readOnly && open && matches.length > 0 ? (
        <div className="tag-suggest" role="listbox">
          {matches.map((tag) => (
            <button
              key={tag}
              type="button"
              className="tag-suggest-item"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => commit(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
