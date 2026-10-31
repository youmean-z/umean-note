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
};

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
        <ThemeToggle pref={themePref} onCycle={onCycleTheme} />
      </div>
    </nav>
  );
}
