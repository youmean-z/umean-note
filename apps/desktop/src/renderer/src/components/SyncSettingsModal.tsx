import { useEffect, useId, useRef, useState } from 'react';
import { readSyncSettings, writeSyncSettings } from '../lib/syncSettings';

type SyncSettingsModalProps = {
  onClose: () => void;
};

export function SyncSettingsModal({ onClose }: SyncSettingsModalProps) {
  const titleId = useId();
  const urlRef = useRef<HTMLInputElement>(null);
  const initial = readSyncSettings();
  const [serverUrl, setServerUrl] = useState(initial.serverUrl);
  const [apiKey, setApiKey] = useState(initial.apiKey);

  useEffect(() => {
    const id = window.setTimeout(() => urlRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, []);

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

  const save = () => {
    writeSyncSettings({ serverUrl, apiKey });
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
        <h2 id={titleId}>同步设置</h2>
        <p className="modal-hint">配置个人同步服务。地址与 API Key 仅保存在本机。</p>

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
          <button type="button" className="btn" onClick={save}>
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
