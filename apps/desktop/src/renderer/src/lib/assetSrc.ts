import {
  mapImageSrcs,
  parseAssetDisplayUrl,
  parseAssetSrc,
  toAssetDisplayUrl,
  toAssetSrc,
  type NoteContent,
} from '@umean-note/shared';

/** Editor / protocol URLs → stable `asset:` keys for SQLite. */
export function contentToPersistedAssets(doc: NoteContent): NoteContent {
  return mapImageSrcs(doc, (src) => {
    const fromDisplay = parseAssetDisplayUrl(src);
    if (fromDisplay) {
      return toAssetSrc(fromDisplay);
    }
    return src;
  });
}

/** Stored `asset:` keys → `umean-asset://` for the desktop editor. */
export function contentToDisplayAssets(doc: NoteContent): NoteContent {
  return mapImageSrcs(doc, (src) => {
    const key = parseAssetSrc(src);
    if (key) {
      return toAssetDisplayUrl(key);
    }
    return src;
  });
}
