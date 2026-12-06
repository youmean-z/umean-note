export type PromptOptions = {
  label: string;
  defaultValue: string;
};

type PromptOpener = (options: PromptOptions) => Promise<string | null>;

let promptOpener: PromptOpener | null = null;

/** Register the in-app prompt UI (Electron has no window.prompt). */
export function registerPromptOpener(opener: PromptOpener | null): void {
  promptOpener = opener;
}

export async function renameWithPrompt(
  current: string,
  label: string,
): Promise<string | null> {
  if (!promptOpener) {
    return null;
  }
  return promptOpener({ label, defaultValue: current });
}
