import {
  ASSET_JPEG_QUALITY,
  ASSET_MAX_EDGE,
  buildAssetRelativeKey,
  type NoteId,
} from '@umean-note/shared';
import { copyAsync, getInfoAsync } from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { getMobileAssetRepository } from '../assetService';
import { ensureAssetDir, rememberAssetDisplay } from './assets';

export type PickedLocalImage = {
  relativeKey: string;
  dataUri: string;
};

function resizeActions(width?: number | null, height?: number | null) {
  const w = width ?? 0;
  const h = height ?? 0;
  if (w <= 0 || h <= 0) {
    return [{ resize: { width: ASSET_MAX_EDGE } }];
  }
  const longest = Math.max(w, h);
  if (longest <= ASSET_MAX_EDGE) {
    return [];
  }
  if (w >= h) {
    return [{ resize: { width: ASSET_MAX_EDGE } }];
  }
  return [{ resize: { height: ASSET_MAX_EDGE } }];
}

async function compressAndSave(
  uri: string,
  noteId: NoteId,
  width?: number | null,
  height?: number | null,
): Promise<PickedLocalImage | null> {
  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    resizeActions(width, height),
    {
      compress: ASSET_JPEG_QUALITY,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    },
  );
  if (!manipulated.base64) {
    return null;
  }

  const relativeKey = buildAssetRelativeKey();
  const dest = await ensureAssetDir(relativeKey);
  await copyAsync({ from: manipulated.uri, to: dest });

  let size = 0;
  try {
    const info = await getInfoAsync(dest);
    if (info.exists && typeof info.size === 'number') {
      size = info.size;
    }
  } catch {
    size = Math.floor((manipulated.base64.length * 3) / 4);
  }

  const assets = await getMobileAssetRepository();
  await assets.upsert({
    storageKey: relativeKey,
    noteId,
    mime: 'image/jpeg',
    size,
    dirty: true,
  });

  const dataUri = `data:image/jpeg;base64,${manipulated.base64}`;
  rememberAssetDisplay(dataUri, relativeKey);
  return { relativeKey, dataUri };
}

async function fromPickerResult(
  result: ImagePicker.ImagePickerResult,
  noteId: NoteId,
): Promise<PickedLocalImage | null> {
  if (result.canceled || !result.assets[0]?.uri) {
    return null;
  }
  const asset = result.assets[0];
  return compressAndSave(asset.uri, noteId, asset.width, asset.height);
}

/** Open system photo library, compress, save under assets/, return data URI. */
export async function pickLibraryImage(noteId: NoteId): Promise<PickedLocalImage | null> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 1,
      exif: false,
    });
    return fromPickerResult(result, noteId);
  } catch {
    return null;
  }
}

/** Open camera, compress, save under assets/, return data URI. */
export async function takeCameraImage(noteId: NoteId): Promise<PickedLocalImage | null> {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      return null;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 1,
      exif: false,
    });
    return fromPickerResult(result, noteId);
  } catch {
    return null;
  }
}
