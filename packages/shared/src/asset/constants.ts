/** Longest edge after resize (px). Shorter images are not upscaled. */
export const ASSET_MAX_EDGE = 1600;

/** JPEG quality for local asset writes (0–1). */
export const ASSET_JPEG_QUALITY = 0.85;

/** Stable note JSON prefix: `asset:YYYY/MM/DD/<id>.jpg`. */
export const ASSET_SRC_PREFIX = 'asset:' as const;

/** Desktop custom protocol for displaying local assets. */
export const ASSET_PROTOCOL = 'umean-asset' as const;

/**
 * Fixed non-numeric host for display URLs.
 * Chromium treats a pure-numeric host (e.g. year `2026`) as IPv4 (`0.0.7.234`).
 */
export const ASSET_DISPLAY_HOST = 'local' as const;
