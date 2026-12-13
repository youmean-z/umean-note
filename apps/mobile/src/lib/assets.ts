import {
  collectImageSrcs,
  isValidAssetRelativeKey,
  mapImageSrcs,
  parseAssetSrc,
  toAssetSrc,
  type NoteContent,
} from '@umean-note/shared';
import {
  EncodingType,
  documentDirectory,
  makeDirectoryAsync,
  readAsStringAsync,
} from 'expo-file-system/legacy';

/** data URI (or other display src) → relative asset key */
const displayToKey = new Map<string, string>();

export function rememberAssetDisplay(displaySrc: string, relativeKey: string): void {
  if (!displaySrc || !isValidAssetRelativeKey(relativeKey)) {
    return;
  }
  displayToKey.set(displaySrc, relativeKey);
}

export function assetFileUri(relativeKey: string): string {
  if (!isValidAssetRelativeKey(relativeKey)) {
    throw new Error(`invalid asset relative key: ${relativeKey}`);
  }
  const root = documentDirectory;
  if (!root) {
    throw new Error('documentDirectory unavailable');
  }
  return `${root}assets/${relativeKey}`;
}

export async function ensureAssetDir(relativeKey: string): Promise<string> {
  const fileUri = assetFileUri(relativeKey);
  const dir = fileUri.slice(0, fileUri.lastIndexOf('/') + 1);
  await makeDirectoryAsync(dir, { intermediates: true });
  return fileUri;
}

export async function readAssetAsDataUri(relativeKey: string): Promise<string | null> {
  try {
    const base64 = await readAsStringAsync(assetFileUri(relativeKey), {
      encoding: EncodingType.Base64,
    });
    return `data:image/jpeg;base64,${base64}`;
  } catch {
    return null;
  }
}

/** Editor display srcs → stable `asset:` keys for SQLite. */
export function contentToPersistedAssets(doc: NoteContent): NoteContent {
  return mapImageSrcs(doc, (src) => {
    if (parseAssetSrc(src)) {
      return src;
    }
    const key = displayToKey.get(src);
    if (key) {
      return toAssetSrc(key);
    }
    return src;
  });
}

/** Stored `asset:` keys → data URIs for the mobile WebView editor. */
export async function contentToDisplayAssets(doc: NoteContent): Promise<NoteContent> {
  const replacements = new Map<string, string>();
  for (const src of collectImageSrcs(doc)) {
    const key = parseAssetSrc(src);
    if (!key || replacements.has(src)) {
      continue;
    }
    const dataUri = await readAssetAsDataUri(key);
    if (dataUri) {
      rememberAssetDisplay(dataUri, key);
      replacements.set(src, dataUri);
    }
  }
  if (replacements.size === 0) {
    return doc;
  }
  return mapImageSrcs(doc, (src) => replacements.get(src) ?? src);
}
