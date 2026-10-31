export type Section = 'library' | 'snippets';
export type HeadingMode = 'document' | 'chunk';

export type EditorBridge = {
  persistCurrent: () => Promise<void>;
  cancelPendingSave: () => void;
};
