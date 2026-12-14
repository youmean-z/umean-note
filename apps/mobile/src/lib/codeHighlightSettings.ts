import {
  codeBlockLanguagesForEditor,
  defaultCodeHighlightSettings,
  parseCodeHighlightSettings,
  serializeCodeHighlightSettings,
  type CodeHighlightSettings,
} from '@umean-note/shared';
import { COMMON_CODE_BLOCK_LANGUAGE_IDS } from 'umean/core';

export const CODE_HIGHLIGHT_KEY = 'editor.codeHighlight';

export const CODE_BLOCK_LANGUAGE_CHOICES = COMMON_CODE_BLOCK_LANGUAGE_IDS;

const ALL_LANGUAGE_IDS = COMMON_CODE_BLOCK_LANGUAGE_IDS.map((item) => item.id);

export function allCodeBlockLanguageIds(): string[] {
  return [...ALL_LANGUAGE_IDS];
}

export function defaultMobileCodeHighlight(): CodeHighlightSettings {
  return defaultCodeHighlightSettings(ALL_LANGUAGE_IDS);
}

export function parseMobileCodeHighlight(
  raw: string | null,
): CodeHighlightSettings {
  return parseCodeHighlightSettings(raw, ALL_LANGUAGE_IDS);
}

export function serializeMobileCodeHighlight(
  settings: CodeHighlightSettings,
): string {
  return serializeCodeHighlightSettings(settings);
}

export function editorCodeBlockLanguages(
  settings: CodeHighlightSettings,
): string[] {
  return codeBlockLanguagesForEditor(settings);
}
