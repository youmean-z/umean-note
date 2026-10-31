import type { LayoutMode } from '../lib/layoutMode';

type LayoutChromeProps = {
  mode: LayoutMode;
  focusShortcut: string;
  splitShortcut: string;
  onExit: () => void;
  onEnterSplit: () => void;
};

/** Only used in focus mode — sits top-right so it does not cover the title. */
export function LayoutChrome({
  mode,
  focusShortcut,
  splitShortcut,
  onExit,
  onEnterSplit,
}: LayoutChromeProps) {
  if (mode !== 'focus') return null;

  return (
    <div className="layout-chrome">
      <button
        type="button"
        className="layout-chrome-btn"
        title={`退出到日常布局 (Esc)`}
        onClick={onExit}
      >
        退出
      </button>
      <button
        type="button"
        className="layout-chrome-btn"
        title={`半屏 AI (${splitShortcut})`}
        onClick={onEnterSplit}
      >
        打开 AI
      </button>
      <span className="layout-chrome-hint">{focusShortcut}</span>
    </div>
  );
}
