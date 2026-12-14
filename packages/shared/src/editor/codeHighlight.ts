/** 代码高亮开关与启用语言（仅存 id；grammar 由 umean 内置） */
export type CodeHighlightSettings = {
  enabled: boolean;
  /** 启用的语言 id，与 umean COMMON_CODE_BLOCK_LANGUAGE_IDS 对齐 */
  languages: string[];
};

export function defaultCodeHighlightSettings(
  allLanguageIds: readonly string[],
): CodeHighlightSettings {
  return {
    enabled: true,
    languages: [...allLanguageIds],
  };
}

export function parseCodeHighlightSettings(
  raw: string | null | undefined,
  allLanguageIds: readonly string[],
): CodeHighlightSettings {
  const fallback = defaultCodeHighlightSettings(allLanguageIds);
  if (raw == null || raw.trim() === '') {
    return fallback;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<CodeHighlightSettings>;
    const enabled = parsed.enabled !== false;
    const allowed = new Set(allLanguageIds);
    const languages = Array.isArray(parsed.languages)
      ? parsed.languages
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .filter((id) => id.length > 0 && allowed.has(id))
      : fallback.languages;

    return {
      enabled,
      languages: languages.length > 0 || !enabled ? uniqueIds(languages) : fallback.languages,
    };
  } catch {
    return fallback;
  }
}

export function serializeCodeHighlightSettings(
  settings: CodeHighlightSettings,
): string {
  return JSON.stringify({
    enabled: settings.enabled,
    languages: uniqueIds(settings.languages),
  });
}

/** 传给 createEditor / createTenTapBridges 的 codeBlockLanguages */
export function codeBlockLanguagesForEditor(
  settings: CodeHighlightSettings,
): string[] {
  if (!settings.enabled) {
    return [];
  }
  return uniqueIds(settings.languages);
}

function uniqueIds(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    out.push(id);
  }
  return out;
}
