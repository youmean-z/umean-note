import { useEffect, useId, useRef, useState } from 'react';
import type { CodeHighlightSettings } from '@umean-note/shared';
import {
  CODE_BLOCK_LANGUAGE_CHOICES,
  readCodeHighlightSettings,
  writeCodeHighlightSettings,
} from '../lib/codeHighlightSettings';
import { readSyncSettings, writeSyncSettings } from '../lib/syncSettings';

type SettingsTab = 'sync' | 'highlight';

type SyncSettingsModalProps = {
  onClose: () => void;
  onCodeHighlightChange?: (settings: CodeHighlightSettings) => void;
};

export function SyncSettingsModal({
  onClose,
  onCodeHighlightChange,
}: SyncSettingsModalProps) {
  const titleId = useId();
  const urlRef = useRef<HTMLInputElement>(null);
  const initial = readSyncSettings();
  const initialHighlight = readCodeHighlightSettings();
  const [tab, setTab] = useState<SettingsTab>('sync');
  const [serverUrl, setServerUrl] = useState(initial.serverUrl);
  const [apiKey, setApiKey] = useState(initial.apiKey);
  const [highlightEnabled, setHighlightEnabled] = useState(
    initialHighlight.enabled,
  );
  const [enabledLanguages, setEnabledLanguages] = useState(
    () => new Set(initialHighlight.languages),
  );

  useEffect(() => {
    if (tab !== 'sync') {
      return;
    }
    const id = window.setTimeout(() => urlRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [tab]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const toggleLanguage = (id: string) => {
    setEnabledLanguages((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAllLanguages = () => {
    setEnabledLanguages(
      new Set(CODE_BLOCK_LANGUAGE_CHOICES.map((item) => item.id)),
    );
  };

  const resetLanguages = () => {
    setHighlightEnabled(true);
    setEnabledLanguages(
      new Set(CODE_BLOCK_LANGUAGE_CHOICES.map((item) => item.id)),
    );
  };

  const saveSync = () => {
    writeSyncSettings({ serverUrl, apiKey });
    onClose();
  };

  const saveHighlight = () => {
    const highlight: CodeHighlightSettings = {
      enabled: highlightEnabled,
      languages: CODE_BLOCK_LANGUAGE_CHOICES.map((item) => item.id).filter(
        (id) => enabledLanguages.has(id),
      ),
    };
    writeCodeHighlightSettings(highlight);
    onCodeHighlightChange?.(highlight);
    onClose();
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="modal sync-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id={titleId}>设置</h2>
        <div className="modal-tabs" role="tablist" aria-label="设置分类">
          <button
            type="button"
            className="modal-tab"
            role="tab"
            aria-selected={tab === 'sync'}
            onClick={() => setTab('sync')}
          >
            同步
          </button>
          <button
            type="button"
            className="modal-tab"
            role="tab"
            aria-selected={tab === 'highlight'}
            onClick={() => setTab('highlight')}
          >
            代码高亮
          </button>
        </div>

        {tab === 'sync' ? (
          <div role="tabpanel">
            <p className="modal-hint">服务器地址和 API Key 只保存在本机。</p>
            <label className="modal-field">
              <span className="modal-field-label">服务器地址</span>
              <input
                ref={urlRef}
                className="search-input"
                type="url"
                value={serverUrl}
                onChange={(event) => setServerUrl(event.target.value)}
                placeholder="https://example.com"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
            <label className="modal-field">
              <span className="modal-field-label">API Key</span>
              <input
                className="search-input"
                type="password"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder="粘贴服务端发放的 Key"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn-ghost" onClick={onClose}>
                取消
              </button>
              <button type="button" className="btn" onClick={saveSync}>
                保存
              </button>
            </div>
          </div>
        ) : (
          <div role="tabpanel">
            <label className="modal-check-row">
              <input
                type="checkbox"
                checked={highlightEnabled}
                onChange={(event) => setHighlightEnabled(event.target.checked)}
              />
              <span>启用语法高亮</span>
            </label>
            <p className="modal-hint">
              关闭后代码块仍可编辑，但不着色。保存后重建编辑器生效。
            </p>
            <div className="modal-lang-toolbar">
              <button
                type="button"
                className="btn-ghost"
                onClick={selectAllLanguages}
                disabled={!highlightEnabled}
              >
                全选
              </button>
              <button type="button" className="btn-ghost" onClick={resetLanguages}>
                重置默认
              </button>
            </div>
            <div
              className={`modal-lang-list${highlightEnabled ? '' : ' is-disabled'}`}
              role="group"
              aria-label="代码块语言"
            >
              {CODE_BLOCK_LANGUAGE_CHOICES.map((item) => (
                <label key={item.id} className="modal-check-row">
                  <input
                    type="checkbox"
                    checked={enabledLanguages.has(item.id)}
                    disabled={!highlightEnabled}
                    onChange={() => toggleLanguage(item.id)}
                  />
                  <span>{item.label}</span>
                  <span className="modal-lang-id">{item.id}</span>
                </label>
              ))}
            </div>
            <div className="modal-actions">
              <button type="button" className="btn-ghost" onClick={onClose}>
                取消
              </button>
              <button type="button" className="btn" onClick={saveHighlight}>
                保存
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
