import { ASSET_JPEG_QUALITY, ASSET_MAX_EDGE } from '@umean-note/shared';

/** Resize longest edge to ASSET_MAX_EDGE and encode as JPEG. */
export async function compressImageFile(file: File): Promise<ArrayBuffer> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, ASSET_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('canvas 2d unavailable');
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error('JPEG encode failed'));
          }
        },
        'image/jpeg',
        ASSET_JPEG_QUALITY,
      );
    });
    return blob.arrayBuffer();
  } finally {
    bitmap.close();
  }
}
