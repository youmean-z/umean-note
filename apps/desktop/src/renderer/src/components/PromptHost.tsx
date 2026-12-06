import { useEffect, useState } from 'react';
import { registerPromptOpener, type PromptOptions } from '../lib/prompt';
import { PromptDialog } from './PromptDialog';

type PendingPrompt = PromptOptions & {
  resolve: (value: string | null) => void;
};

/** Mount once near the app root so rename/create can await an in-app dialog. */
export function PromptHost() {
  const [pending, setPending] = useState<PendingPrompt | null>(null);

  useEffect(() => {
    registerPromptOpener(
      (options) =>
        new Promise<string | null>((resolve) => {
          setPending({ ...options, resolve });
        }),
    );
    return () => registerPromptOpener(null);
  }, []);

  if (!pending) {
    return null;
  }

  return (
    <PromptDialog
      title={pending.label}
      defaultValue={pending.defaultValue}
      onCancel={() => {
        pending.resolve(null);
        setPending(null);
      }}
      onConfirm={(value) => {
        pending.resolve(value);
        setPending(null);
      }}
    />
  );
}
