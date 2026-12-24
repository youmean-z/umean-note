import { deleteAsync, EncodingType, readAsStringAsync, writeAsStringAsync } from 'expo-file-system/legacy';
import {
  applyDeviceRemap,
  readKv,
  writeKv,
  type Asset,
  type CreateNoteInput,
  type Note,
  type NoteId,
  type SyncStore,
  type UpdateNoteInput,
} from '@umean-note/shared';
import { assetFileUri, ensureAssetDir } from './lib/assets';
import { getMobileBackend } from './noteService';

function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return globalThis.btoa(binary);
}

function decodeBase64(value: string): Uint8Array {
  const binary = globalThis.atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function createMobileSyncStore(): Promise<SyncStore> {
  const backend = await getMobileBackend();
  return {
    readKv: (key) => readKv(backend.driver, key),
    writeKv: (key, value) => writeKv(backend.driver, key, value),
    listNotes: () => backend.notes.list({ includeDeleted: true }),
    getNote: (id) => backend.notes.get(id, { includeDeleted: true }),
    insertNote: (input: CreateNoteInput) => backend.notes.create(input),
    updateNote: (id: NoteId, patch: UpdateNoteInput) => backend.notes.update(id, patch),
    applyRemoteNote: (note: Note) => backend.notes.applyRemote(note),
    markNoteClean: (id, version) => backend.notes.markClean([{ id, version }]),
    markForResync: async () => {
      await backend.notes.markForResync();
      await backend.assets.markForResync();
    },
    remapDevices: async (mapping) => {
      await applyDeviceRemap(backend.driver, mapping);
    },
    listDirtyAssets: () => backend.assets.listDirty(),
    listAssets: () => backend.assets.list(),
    getAsset: (storageKey) => backend.assets.get(storageKey),
    applyRemoteAsset: (asset: Asset) => backend.assets.applyRemote(asset),
    markAssetClean: (storageKey, version) =>
      backend.assets.markClean([{ storageKey, version }]),
    readAssetBytes: async (storageKey) => {
      try {
        const encoded = await readAsStringAsync(assetFileUri(storageKey), {
          encoding: EncodingType.Base64,
        });
        return decodeBase64(encoded);
      } catch {
        return null;
      }
    },
    writeAssetFile: async (storageKey, bytes, noteId) => {
      await ensureAssetDir(storageKey);
      await writeAsStringAsync(assetFileUri(storageKey), encodeBase64(bytes), {
        encoding: EncodingType.Base64,
      });
      await backend.assets.upsert({
        storageKey,
        noteId,
        mime: 'image/jpeg',
        size: bytes.byteLength,
        dirty: true,
      });
    },
    hardDeleteAsset: async (storageKey) => {
      await backend.assets.hardDelete(storageKey);
      try {
        await deleteAsync(assetFileUri(storageKey), { idempotent: true });
      } catch {
        /* already gone */
      }
    },
  };
}
