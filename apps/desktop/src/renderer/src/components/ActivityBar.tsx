import type { LayoutMode } from '../lib/layoutMode';
import type { ThemePref } from '../lib/theme';
import type { Section } from '../types';
import { ThemeToggle } from './ThemeToggle';

type ActivityBarProps = {
  section: Section;
  workspace: boolean;
  layoutMode: LayoutMode;
  sidebarCollapsed: boolean;
  sidebarShortcut: string;
  aiPanelCollapsed: boolean;
  aiPanelShortcut: string;
  focusShortcut: string;
  splitShortcut: string;
  themePref: ThemePref;
  onSwitchSection: (section: Section) => void;
  onToggleSidebar: () => void;
  onToggleAiPanel: () => void;
  onToggleSplit: () => void;
  onToggleFocus: () => void;
  onCycleTheme: () => void;
  onOpenSettings: () => void;
  readOnly: boolean;
  onToggleReadOnly: () => void;
};

function ReadOnlyIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <rect
        x="3.2"
        y="7"
        width="9.6"
        height="6.2"
        rx="1.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        d="M5.2 7V5.1a2.8 2.8 0 0 1 5.6 0V7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path
        d="M6.4 1.8h3.2l.35 1.55a4.8 4.8 0 0 1 1.2.7l1.55-.45 1.6 2.77-1.2 1.05c.08.4.12.8.12 1.18s-.04.78-.12 1.18l1.2 1.05-1.6 2.77-1.55-.45a4.8 4.8 0 0 1-1.2.7L9.6 14.2H6.4l-.35-1.55a4.8 4.8 0 0 1-1.2-.7l-1.55.45-1.6-2.77 1.2-1.05A5.6 5.6 0 0 1 2.8 8c0-.38.04-.78.12-1.18L1.72 5.77l1.6-2.77 1.55.45c.36-.3.76-.53 1.2-.7L6.4 1.8z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

export function ActivityBar({
  section,
  workspace,
  layoutMode,
  sidebarCollapsed,
  sidebarShortcut,
  aiPanelCollapsed,
  aiPanelShortcut,
  focusShortcut,
  splitShortcut,
  themePref,
  onSwitchSection,
  onToggleSidebar,
  onToggleAiPanel,
  onToggleSplit,
  onToggleFocus,
  onCycleTheme,
  onOpenSettings,
  readOnly,
  onToggleReadOnly,
}: ActivityBarProps) {
  return (
    <nav className="activity-bar" aria-label="主导航">
      <div className="activity-top">
        <button
          type="button"
          className={section === 'snippets' ? 'activity-item active' : 'activity-item'}
          aria-current={section === 'snippets' ? 'page' : undefined}
          title="随记"
          onClick={() => onSwitchSection('snippets')}
        >
          <span className="activity-glyph" aria-hidden="true">
            ✎
          </span>
          <span className="activity-label">随记</span>
        </button>
        <button
          type="button"
          className={section === 'library' ? 'activity-item active' : 'activity-item'}
          aria-current={section === 'library' ? 'page' : undefined}
          title="笔记"
          onClick={() => onSwitchSection('library')}
        >
          <span className="activity-glyph" aria-hidden="true">
            ☰
          </span>
          <span className="activity-label">笔记</span>
        </button>

        {workspace ? (
          <>
            <div className="activity-divider" aria-hidden="true" />
            <button
              type="button"
              className={sidebarCollapsed ? 'activity-item' : 'activity-item active'}
              aria-label={sidebarCollapsed ? '显示列表' : '隐藏列表'}
              title={`${sidebarCollapsed ? '显示' : '隐藏'}列表 (${sidebarShortcut})`}
              onClick={onToggleSidebar}
            >
              <span className="activity-glyph" aria-hidden="true">
                ▤
              </span>
              <span className="activity-label">列表</span>
            </button>
            <button
              type="button"
              className={aiPanelCollapsed ? 'activity-item' : 'activity-item active'}
              aria-label={aiPanelCollapsed ? '显示 AI 面板' : '隐藏 AI 面板'}
              title={`${aiPanelCollapsed ? '显示' : '隐藏'} AI 面板 (${aiPanelShortcut})`}
              onClick={onToggleAiPanel}
            >
              <span className="activity-glyph" aria-hidden="true">
                ✦
              </span>
              <span className="activity-label">AI</span>
            </button>
            <button
              type="button"
              className={layoutMode === 'split' ? 'activity-item active' : 'activity-item'}
              aria-label={layoutMode === 'split' ? '退出半屏' : '半屏写作'}
              title={`${layoutMode === 'split' ? '退出半屏' : '半屏写作'} (${splitShortcut})`}
              onClick={onToggleSplit}
            >
              <span className="activity-glyph" aria-hidden="true">
                ⊟
              </span>
              <span className="activity-label">半屏</span>
            </button>
            <button
              type="button"
              className={layoutMode === 'focus' ? 'activity-item active' : 'activity-item'}
              aria-label={layoutMode === 'focus' ? '退出专注' : '专注写作'}
              title={`${layoutMode === 'focus' ? '退出专注' : '专注写作'} (${focusShortcut})`}
              onClick={onToggleFocus}
            >
              <span className="activity-glyph" aria-hidden="true">
                ◻
              </span>
              <span className="activity-label">专注</span>
            </button>
          </>
        ) : null}
      </div>

      <div className="activity-bottom">
        <button
          type="button"
          className="icon-btn"
          aria-label="设置"
          title="设置"
          onClick={onOpenSettings}
        >
          <SettingsIcon />
        </button>
        <button
          type="button"
          className={readOnly ? 'icon-btn icon-btn-active' : 'icon-btn'}
          aria-pressed={readOnly}
          aria-label={readOnly ? '退出只读' : '只读'}
          title={readOnly ? '退出只读，恢复编辑' : '只读'}
          onClick={onToggleReadOnly}
        >
          <ReadOnlyIcon />
        </button>
        <ThemeToggle pref={themePref} onCycle={onCycleTheme} />
      </div>
    </nav>
  );
}
