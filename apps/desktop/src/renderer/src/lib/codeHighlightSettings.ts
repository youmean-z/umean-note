import {
  codeBlockLanguagesForEditor,
  parseCodeHighlightSettings,
  serializeCodeHighlightSettings,
  type CodeHighlightSettings,
} from '@umean-note/shared';
import { COMMON_CODE_BLOCK_LANGUAGE_IDS } from 'umean/core';

export const CODE_HIGHLIGHT_KEY = 'umean-note.codeHighlight';

export const CODE_BLOCK_LANGUAGE_CHOICES = COMMON_CODE_BLOCK_LANGUAGE_IDS;

const ALL_LANGUAGE_IDS = COMMON_CODE_BLOCK_LANGUAGE_IDS.map((item) => item.id);

export function readCodeHighlightSettings(): CodeHighlightSettings {
  try {
    return parseCodeHighlightSettings(
      localStorage.getItem(CODE_HIGHLIGHT_KEY),
      ALL_LANGUAGE_IDS,
    );
  } catch {
    return parseCodeHighlightSettings(null, ALL_LANGUAGE_IDS);
  }
}

export function writeCodeHighlightSettings(
  settings: CodeHighlightSettings,
): void {
  localStorage.setItem(
    CODE_HIGHLIGHT_KEY,
    serializeCodeHighlightSettings(settings),
  );
}

export function editorCodeBlockLanguages(
  settings: CodeHighlightSettings = readCodeHighlightSettings(),
): string[] {
  return codeBlockLanguagesForEditor(settings);
}
