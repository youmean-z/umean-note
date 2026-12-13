import { app, protocol } from 'electron';
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, sep } from 'node:path';
import {
  ASSET_DISPLAY_HOST,
  ASSET_PROTOCOL,
  buildAssetRelativeKey,
  isValidAssetRelativeKey,
  type NoteId,
} from '@umean-note/shared';
import { dbApi } from './db';

export function getAssetsRoot(): string {
  return join(app.getPath('userData'), 'assets');
}

export function resolveAssetPath(relativeKey: string): string {
  if (!isValidAssetRelativeKey(relativeKey)) {
    throw new Error(`invalid asset relative key: ${relativeKey}`);
  }
  const root = getAssetsRoot();
  const full = normalize(join(root, ...relativeKey.split('/')));
  const rootWithSep = root.endsWith(sep) ? root : `${root}${sep}`;
  if (full !== root && !full.startsWith(rootWithSep)) {
    throw new Error('asset path escape');
  }
  return full;
}

export async function saveAssetBytes(
  bytes: ArrayBuffer | Uint8Array,
  noteId: NoteId,
): Promise<string> {
  const relativeKey = buildAssetRelativeKey();
  const full = resolveAssetPath(relativeKey);
  mkdirSync(dirname(full), { recursive: true });
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  writeFileSync(full, data);
  await dbApi.assets.upsert({
    storageKey: relativeKey,
    noteId,
    mime: 'image/jpeg',
    size: data.byteLength,
    dirty: true,
  });
  return relativeKey;
}

export function readAssetBytes(relativeKey: string): Uint8Array | null {
  try {
    return readFileSync(resolveAssetPath(relativeKey));
  } catch {
    return null;
  }
}

export async function writeAssetFile(
  relativeKey: string,
  bytes: Uint8Array,
  noteId: NoteId,
): Promise<void> {
  if (!isValidAssetRelativeKey(relativeKey)) {
    throw new Error(`invalid asset relative key: ${relativeKey}`);
  }
  const full = resolveAssetPath(relativeKey);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, bytes);
  await dbApi.assets.upsert({
    storageKey: relativeKey,
    noteId,
    mime: 'image/jpeg',
    size: bytes.byteLength,
    dirty: true,
  });
}

export function deleteAssetFile(relativeKey: string): void {
  try {
    unlinkSync(resolveAssetPath(relativeKey));
  } catch {
    /* already gone */
  }
}

/** Must run before `app.whenReady()`. */
export function registerAssetSchemePrivileged(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: ASSET_PROTOCOL,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        bypassCSP: true,
        stream: true,
      },
    },
  ]);
}

function relativeKeyFromRequestUrl(requestUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(requestUrl);
  } catch {
    return null;
  }
  if (url.hostname !== ASSET_DISPLAY_HOST) {
    return null;
  }
  const relativeKey = decodeURIComponent(url.pathname)
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
  return isValidAssetRelativeKey(relativeKey) ? relativeKey : null;
}

export function registerAssetProtocolHandler(): void {
  protocol.handle(ASSET_PROTOCOL, (request) => {
    try {
      const relativeKey = relativeKeyFromRequestUrl(request.url);
      if (!relativeKey) {
        return new Response('Not Found', { status: 404 });
      }
      const filePath = resolveAssetPath(relativeKey);
      // Serve bytes directly — net.fetch(file://) 404s on paths with spaces
      // (e.g. macOS "Application Support").
      const body = readFileSync(filePath);
      return new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'no-cache',
        },
      });
    } catch {
      return new Response('Not Found', { status: 404 });
    }
  });
}
