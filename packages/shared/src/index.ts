export type {
  Note,
  NoteId,
  NoteKind,
  NoteContent,
  CreateNoteInput,
  UpdateNoteInput,
} from './types/note.js';
export { emptyDoc, LIBRARY_NOTE_ID } from './types/note.js';
export type { Asset, UpsertAssetInput } from './types/asset.js';

export type { NoteRepository, ListNotesOptions, TagCount } from './storage/types.js';
export { normalizeTags, suggestTags, tagsAfterRename } from './note/tags.js';
export { MemoryNoteRepository } from './storage/memory.js';
export { SqliteNoteRepository } from './storage/sqlite.js';
export { SqliteAssetRepository } from './storage/assetSqlite.js';
export type { SqlDriver, SqlValue } from './storage/sql.js';
export {
  SCHEMA_SQL,
  SCHEMA_VERSION,
  KV_ID_STATE,
  KV_SYNC_CURSOR,
  KV_ASSET_SYNC_CURSOR,
  KV_INSTALL_ID,
  KV_SYNC_ORIGIN,
  KV_SYNC_EPOCH,
  KV_SYNC_ALLOCATE,
  KV_SHELF_ORDER,
} from './storage/schema.js';
export { migrateDatabase } from './storage/migrate.js';
export { noteFromRow, noteToRowValues } from './storage/row.js';
export type { NoteRow, SqlInsertValues } from './storage/row.js';
export { SqliteIdStateStore } from './storage/idStateSqlite.js';
export {
  readSyncCursor,
  writeSyncCursor,
  readAssetSyncCursor,
  writeAssetSyncCursor,
  readKv,
  writeKv,
} from './storage/syncCursor.js';

export { NoteService } from './note/service.js';
export { titleFromContent, UNTITLED_NOTE_TITLE } from './note/title.js';
export {
  filterNotesByQuery,
  firstParagraphPreview,
  noteMatchesQuery,
  plainTextFromContent,
} from './note/search.js';
export {
  appendSnippetContent,
  insertSnippetContentAtCaret,
  locateTopLevelBlock,
  prepareSnippetBlocks,
} from './note/insert.js';
export { sortByOrder, moveId, appendId, removeId } from './note/order.js';

export type { DeviceIdAllocator } from './id/allocator.js';
export { LocalRandomAllocator } from './id/allocator.js';
export type { IdGeneratorState, IdStateStore } from './id/store.js';
export {
  createDefaultIdStateStore,
  createLocalStorageIdStateStore,
  createMemoryIdStateStore,
  emptyIdState,
  normalizeIdState,
} from './id/store.js';
export {
  ID_DEVICE_BITS,
  ID_MAX_DEVICE,
  ID_MAX_SEQ,
  ID_MAX_TIMESTAMP,
  ID_POOL_REFILL_AT,
  ID_POOL_TARGET_SIZE,
  ID_SEQ_BITS,
  ID_SMALL_ROLLBACK_SECONDS,
  ID_TIME_BITS,
  SECONDS_YEAR0_TO_UNIX,
} from './id/constants.js';
export {
  decodeId,
  encodeId,
  isDeviceId,
  isNoteId,
  randomDeviceId,
  timestampFromYear0,
} from './id/encode.js';
export {
  SnowflakeIdGenerator,
  configureIdGenerator,
  getIdGenerator,
  nextId,
  syncIdGenerator,
} from './id/index.js';

export {
  applyDeviceRemap,
  remapRecords,
} from './sync/remap.js';
export { canonicalJSON, noteContentHash } from './sync/hash.js';
export { sha256Hex, sha256Utf8 } from './sync/sha256.js';
export {
  deviceIdsInUse,
  normalizeSyncOrigin,
  runSync,
  type RunSyncOptions,
  type SyncRunResult,
  type SyncSettings as SyncCredentials,
  type SyncStore,
} from './sync/engine.js';
export { startSilentSync, type SilentSyncOptions } from './sync/schedule.js';
export {
  listBookPosts,
  listCategories,
  noteEditedSincePublish,
  publishErrorMessage,
  publishNote,
  removeAfterUnpublish,
  unpublishNote,
  PublishRequestError,
  type BlogCategory,
  type BookPostStatus,
  type PublishNoteOptions,
} from './sync/publish.js';

export {
  ASSET_JPEG_QUALITY,
  ASSET_MAX_EDGE,
  ASSET_DISPLAY_HOST,
  ASSET_PROTOCOL,
  ASSET_SRC_PREFIX,
  buildAssetRelativeKey,
  collectImageSrcs,
  isAssetSrc,
  isValidAssetRelativeKey,
  mapImageSrcs,
  parseAssetDisplayUrl,
  parseAssetSrc,
  randomAssetId,
  toAssetDisplayUrl,
  toAssetSrc,
} from './asset/index.js';

export {
  codeBlockLanguagesForEditor,
  defaultCodeHighlightSettings,
  parseCodeHighlightSettings,
  serializeCodeHighlightSettings,
  type CodeHighlightSettings,
} from './editor/codeHighlight.js';
