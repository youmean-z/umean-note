import { useEffect } from 'react';
import type { BlogCategory } from '@umean-note/shared';

type CategoryDialogProps = {
  categories: BlogCategory[];
  onSelect: (id: number) => void;
  onCancel: () => void;
};

export function CategoryDialog({ categories, onSelect, onCancel }: CategoryDialogProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onCancel]);

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        className="modal"
        role="dialog"
        aria-labelledby="category-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="category-dialog-title">选择分类</h2>
        <p className="modal-hint">这本书的第一篇公开文章需要一个分类。</p>
        <ul className="category-list">
          {categories.map((category) => (
            <li key={category.id}>
              <button type="button" className="btn category-option" onClick={() => onSelect(category.id)}>
                {category.name}
              </button>
            </li>
          ))}
        </ul>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            取消
          </button>
        </div>
      </div>
    </div>
  );
}

type NoticeDialogProps = {
  message: string;
  onClose: () => void;
};

export function NoticeDialog({ message, onClose }: NoticeDialogProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal-confirm" role="alertdialog" onClick={(event) => event.stopPropagation()}>
        <p className="modal-hint">{message}</p>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>
            好
          </button>
        </div>
      </div>
    </div>
  );
}
