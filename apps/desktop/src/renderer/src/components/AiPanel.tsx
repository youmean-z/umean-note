import { useEffect, useRef, useState, type FormEvent } from 'react';

type ChatRole = 'user' | 'assistant' | 'system';

type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
};

const SEED_MESSAGES: ChatMessage[] = [
  {
    id: 'seed-1',
    role: 'assistant',
    content: '选中一段文字，或对整篇文章提出修改要求。多轮聊完后，再决定是否应用到笔记。',
  },
  {
    id: 'seed-2',
    role: 'user',
    content: '把这段写得更简洁一点。',
  },
  {
    id: 'seed-3',
    role: 'assistant',
    content: '（示例回复）AI 接入后，这里会显示润色结果预览。当前仅为界面占位。',
  },
];

type AiPanelProps = {
  collapsed: boolean;
  shortcut: string;
  onToggle: () => void;
  focusShortcut?: string;
  onEnterFocus?: () => void;
  splitShortcut?: string;
  onEnterSplit?: () => void;
};

export function AiPanel({
  collapsed,
  shortcut,
  onToggle,
  focusShortcut,
  onEnterFocus,
  splitShortcut,
  onEnterSplit,
}: AiPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(SEED_MESSAGES);
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, collapsed]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };
    const reply: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      content: 'AI 功能尚未接入。界面壳子可用，后续会在这里回复并支持应用到笔记。',
    };
    setMessages((prev) => [...prev, userMsg, reply]);
    setDraft('');
  };

  return (
    <aside className="ai-panel" aria-hidden={collapsed} aria-label="AI 助手">
      <div className="ai-panel-column">
        <div className="ai-panel-header">
          <div className="ai-panel-title-wrap">
            <h2>AI 助手</h2>
            <span className="ai-panel-badge">预览</span>
          </div>
          <div className="ai-panel-header-actions">
            {onEnterSplit ? (
              <button
                type="button"
                className="btn-ghost"
                title={splitShortcut ? `半屏写作 (${splitShortcut})` : '半屏写作'}
                onClick={onEnterSplit}
              >
                半屏
              </button>
            ) : null}
            {onEnterFocus ? (
              <button
                type="button"
                className="btn-ghost"
                title={focusShortcut ? `专注写作 (${focusShortcut})` : '专注写作'}
                onClick={onEnterFocus}
              >
                专注
              </button>
            ) : null}
            <button
              type="button"
              className="icon-btn"
              aria-label="关闭 AI 面板"
              title={shortcut ? `关闭 (${shortcut})` : '关闭'}
              onClick={onToggle}
            >
              ›
            </button>
          </div>
        </div>

        <div className="ai-scope">
          <button type="button" className="ai-scope-btn" disabled title="即将接入">
            润色选中
          </button>
          <button type="button" className="ai-scope-btn" disabled title="即将接入">
            润色全文
          </button>
        </div>

        <div className="ai-messages" ref={listRef}>
          {messages.map((msg) => (
            <div key={msg.id} className={`ai-msg ai-msg-${msg.role}`}>
              <div className="ai-msg-role">{msg.role === 'user' ? '你' : '助手'}</div>
              <div className="ai-msg-body">{msg.content}</div>
            </div>
          ))}
        </div>

        <div className="ai-actions">
          <button type="button" className="btn" disabled title="即将接入">
            应用到笔记
          </button>
          <button type="button" className="btn-ghost" disabled title="即将接入">
            放弃
          </button>
        </div>

        <form className="ai-composer" onSubmit={onSubmit}>
          <textarea
            className="ai-input"
            rows={3}
            value={draft}
            placeholder="提出修改要求…（暂为本地占位）"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button type="submit" className="btn ai-send" disabled={!draft.trim()}>
            发送
          </button>
        </form>
      </div>
    </aside>
  );
}
