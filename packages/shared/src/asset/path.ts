import {
  ASSET_DISPLAY_HOST,
  ASSET_PROTOCOL,
  ASSET_SRC_PREFIX,
} from './constants.js';

/** `YYYY/MM/DD/<16-hex>.jpg` */
const RELATIVE_KEY_RE = /^\d{4}\/\d{2}\/\d{2}\/[a-f0-9]{16}\.jpg$/;

type CryptoLike = { getRandomValues: (array: Uint8Array) => Uint8Array };

export function randomAssetId(): string {
  const bytes = new Uint8Array(8);
  const cryptoApi = (globalThis as { crypto?: CryptoLike }).crypto;
  if (typeof cryptoApi?.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function isValidAssetRelativeKey(key: string): boolean {
  if (!key || key.includes('..') || key.includes('\\') || key.startsWith('/')) {
    return false;
  }
  return RELATIVE_KEY_RE.test(key);
}

export function buildAssetRelativeKey(
  date: Date = new Date(),
  random: string = randomAssetId(),
): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const id = /^[a-f0-9]{16}$/.test(random) ? random : randomAssetId();
  return `${y}/${m}/${d}/${id}.jpg`;
}

export function toAssetSrc(relativeKey: string): string {
  if (!isValidAssetRelativeKey(relativeKey)) {
    throw new Error(`invalid asset relative key: ${relativeKey}`);
  }
  return `${ASSET_SRC_PREFIX}${relativeKey}`;
}

export function isAssetSrc(src: string): boolean {
  return typeof src === 'string' && parseAssetSrc(src) !== null;
}

/** Returns relative key or null if not a valid `asset:` src. */
export function parseAssetSrc(src: string): string | null {
  if (typeof src !== 'string' || !src.startsWith(ASSET_SRC_PREFIX)) {
    return null;
  }
  const key = src.slice(ASSET_SRC_PREFIX.length);
  return isValidAssetRelativeKey(key) ? key : null;
}

/** Display URL for desktop: `umean-asset://local/YYYY/MM/DD/….jpg` */
export function toAssetDisplayUrl(relativeKey: string): string {
  if (!isValidAssetRelativeKey(relativeKey)) {
    throw new Error(`invalid asset relative key: ${relativeKey}`);
  }
  return `${ASSET_PROTOCOL}://${ASSET_DISPLAY_HOST}/${relativeKey}`;
}

/** Parse `umean-asset://local/…` display URL → relative key, or null. */
export function parseAssetDisplayUrl(src: string): string | null {
  if (typeof src !== 'string') {
    return null;
  }
  const prefix = `${ASSET_PROTOCOL}://${ASSET_DISPLAY_HOST}/`;
  if (!src.startsWith(prefix)) {
    return null;
  }
  const key =
    src
      .slice(prefix.length)
      .replace(/\/+$/, '')
      .split('?')[0]
      ?.split('#')[0] ?? '';
  return isValidAssetRelativeKey(key) ? key : null;
}
