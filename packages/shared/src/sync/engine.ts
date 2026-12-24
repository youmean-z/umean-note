import { buildAssetRelativeKey, mapImageSrcs, toAssetSrc } from '../asset/index.js';
import { decodeId } from '../id/encode.js';
import { getIdGenerator, nextId } from '../id/index.js';
import { LIBRARY_NOTE_ID, type CreateNoteInput, type Note, type NoteContent, type NoteId, type UpdateNoteInput } from '../types/note.js';
import type { Asset } from '../types/asset.js';
import {
  KV_ASSET_SYNC_CURSOR,
  KV_INSTALL_ID,
  KV_SYNC_ALLOCATE,
  KV_SYNC_CURSOR,
  KV_SYNC_EPOCH,
  KV_SYNC_ORIGIN,
} from '../storage/schema.js';
import type { IdGeneratorState } from '../id/store.js';
import { contentWithConflictLabel, titleFromContent } from '../note/title.js';
import { noteContentHash } from './hash.js';
import { sha256Hex } from './sha256.js';

export type SyncResponse = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
  arrayBuffer: () => Promise<ArrayBuffer>;
};

export type SyncFetch = (
  input: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string | Uint8Array },
) => Promise<SyncResponse>;

const BATCH = 20;
const POOL_TARGET = 3;

export type SyncSettings = {
  serverUrl: string;
  apiKey: string;
};

export interface SyncStore {
  readKv(key: string): Promise<string | null>;
  writeKv(key: string, value: string): Promise<void>;
  listNotes(): Promise<Note[]>;
  getNote(id: NoteId): Promise<Note | null>;
  insertNote(input: CreateNoteInput): Promise<Note>;
  updateNote(id: NoteId, patch: UpdateNoteInput): Promise<Note>;
  applyRemoteNote(note: Note): Promise<void>;
  markNoteClean(id: NoteId, version: number): Promise<void>;
  /** Mark every note and asset dirty and clear acked versions. Does not change updatedAt or version. */
  markForResync(): Promise<void>;
  remapDevices(mapping: Record<number, number>): Promise<void>;
  listDirtyAssets(): Promise<Asset[]>;
  listAssets(): Promise<Asset[]>;
  getAsset(storageKey: string): Promise<Asset | null>;
  applyRemoteAsset(asset: Asset): Promise<void>;
  markAssetClean(storageKey: string, version: number): Promise<void>;
  readAssetBytes(storageKey: string): Promise<Uint8Array | null>;
  writeAssetFile(storageKey: string, bytes: Uint8Array, noteId: NoteId): Promise<void>;
  hardDeleteAsset(storageKey: string): Promise<void>;
}

export type SyncRunResult = {
  ok: boolean;
  skipped: boolean;
  changed: boolean;
  catchUp: boolean;
  retargets: Array<{ from: NoteId; to: NoteId }>;
};

export type RunSyncOptions = {
  getSettings: () => SyncSettings | Promise<SyncSettings>;
  store: SyncStore;
  persistCurrent?: () => Promise<void>;
  fetchImpl?: SyncFetch;
  onCatchUp?: (active: boolean) => void;
};

type WireNote = {
  id: number;
  kind: Note['kind'];
  parentId: number | null;
  title: string;
  content: NoteContent;
  tags: string[];
  citedIn: number[];
  childOrder: number[];
  createdAt: string;
  updatedAt: string;
  version: number;
  deletedAt: string | null;
};

type PushResult = {
  id: number;
  status: 'accepted' | 'identical' | 'conflict';
  version: number;
  note?: WireNote;
  previous?: WireNote;
};

type ClaimResponse = {
  mapping?: Record<string, number>;
  allocated?: Record<string, number>;
};

export function normalizeSyncOrigin(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export function deviceIdsInUse(state: IdGeneratorState, notes: Note[]): number[] {
  const ids = new Set<number>();
  if (state.active != null) {
    ids.add(state.active);
  }
  for (const id of state.reserve) {
    ids.add(id);
  }
  for (const id of state.pendingRetire) {
    ids.add(id);
  }
  for (const note of notes) {
    if (note.id === LIBRARY_NOTE_ID) {
      continue;
    }
    try {
      ids.add(decodeId(note.id).deviceId);
    } catch {
      /* not a snowflake */
    }
  }
  return [...ids];
}

export async function runSync(options: RunSyncOptions): Promise<SyncRunResult> {
  const result: SyncRunResult = { ok: true, skipped: false, changed: false, catchUp: false, retargets: [] };
  let catchUpActive = false;
  try {
    const settings = await options.getSettings();
    const origin = normalizeSyncOrigin(settings.serverUrl);
    const apiKey = settings.apiKey.trim();
    if (!origin || !apiKey) {
      result.skipped = true;
      return result;
    }
    const fetchImpl = options.fetchImpl ?? defaultFetch();
    const store = options.store;
    const installId = await ensureInstallId(store);

    const bound = await store.readKv(KV_SYNC_ORIGIN);
    const originChanged = bound !== origin;
    if (originChanged) {
      const notes = await store.listNotes();
      const deviceIds = deviceIdsInUse(getIdGenerator().getState(), notes);
      const claim = await postJSON<ClaimResponse>(fetchImpl, origin, apiKey, '/api/sync/devices/claim', {
        installId,
        deviceIds,
        allocateKeys: [],
      });
      const mapping = numberKeyMap(claim.mapping);
      if (Object.keys(mapping).length > 0) {
        await store.remapDevices(mapping);
        getIdGenerator().applyDeviceMapping(mapping);
      }
      result.changed = true;
    }

    await refillPool(fetchImpl, origin, apiKey, installId, store);

    const state = await getJSON<{ syncEpoch?: string; noteMaxSeq?: number; assetMaxSeq?: number }>(
      fetchImpl,
      origin,
      apiKey,
      '/api/sync/state',
    );
    const remoteEpoch = typeof state.syncEpoch === 'string' ? state.syncEpoch.trim() : '';
    if (!remoteEpoch) {
      throw new Error('sync state missing epoch');
    }
    const noteMaxSeq = Number(state.noteMaxSeq) || 0;
    const assetMaxSeq = Number(state.assetMaxSeq) || 0;
    const localEpoch = (await store.readKv(KV_SYNC_EPOCH)) ?? '';
    const noteCursorBefore = Number((await store.readKv(KV_SYNC_CURSOR)) ?? '0') || 0;
    const assetCursorBefore = Number((await store.readKv(KV_ASSET_SYNC_CURSOR)) ?? '0') || 0;
    const historyBroken =
      originChanged ||
      localEpoch === 'pending' ||
      (localEpoch !== '' && localEpoch !== remoteEpoch) ||
      noteCursorBefore > noteMaxSeq ||
      assetCursorBefore > assetMaxSeq;
    if (historyBroken) {
      result.catchUp = true;
      catchUpActive = true;
      options.onCatchUp?.(true);
      await options.persistCurrent?.();
      await store.markForResync();
      await store.writeKv(KV_SYNC_EPOCH, 'pending');
      result.changed = true;
    }

    const dirty = (await store.listNotes()).filter((note) => note.dirty);
    for (let index = 0; index < dirty.length; index += BATCH) {
      const batch = dirty.slice(index, index + BATCH);
      const pushed = await postJSON<{ results: PushResult[] }>(
        fetchImpl,
        origin,
        apiKey,
        '/api/sync/push',
        { notes: batch.map(toPushItem), recover: historyBroken },
      );
      for (let itemIndex = 0; itemIndex < batch.length; itemIndex += 1) {
        const sent = batch[itemIndex]!;
        const outcome = pushed.results[itemIndex];
        if (!outcome) {
          continue;
        }
        const changed = await applyPushResult(
          store,
          sent,
          outcome,
          result.retargets,
          options.persistCurrent,
          historyBroken,
        );
        result.changed = result.changed || changed;
      }
    }

    await pushAssets(fetchImpl, origin, apiKey, store, result, historyBroken);

    let noteCursor = historyBroken ? 0 : noteCursorBefore;
    let assetCursor = historyBroken ? 0 : assetCursorBefore;
    const downloadAssets = !historyBroken;

    const pullOnce = async (): Promise<boolean> => {
      const pulled = await getJSON<{
        notes: Array<{ seq: number; note: WireNote }>;
        noteCursor: number;
        assets: Array<{ seq: number; meta: WireAsset }>;
        assetCursor: number;
      }>(
        fetchImpl,
        origin,
        apiKey,
        `/api/sync/pull?after=${noteCursor}&assetAfter=${assetCursor}&limit=100`,
      );

      for (const change of pulled.notes ?? []) {
        const changed = await applyPulledNote(store, change.note, result.retargets);
        result.changed = result.changed || changed;
      }
      const nextNoteCursor = pulled.noteCursor ?? noteCursor;
      await store.writeKv(KV_SYNC_CURSOR, String(nextNoteCursor));

      for (const change of pulled.assets ?? []) {
        const changed = await applyPulledAsset(
          fetchImpl,
          origin,
          apiKey,
          store,
          change.meta,
          downloadAssets,
        );
        result.changed = result.changed || changed;
      }
      const nextAssetCursor = pulled.assetCursor ?? assetCursor;
      await store.writeKv(KV_ASSET_SYNC_CURSOR, String(nextAssetCursor));

      const advanced = nextNoteCursor > noteCursor || nextAssetCursor > assetCursor;
      noteCursor = nextNoteCursor;
      assetCursor = nextAssetCursor;
      return advanced;
    };

    if (historyBroken) {
      while (noteCursor < noteMaxSeq) {
        const advanced = await pullOnce();
        if (!advanced) {
          break;
        }
      }
    } else {
      await pullOnce();
    }

    await store.writeKv(KV_SYNC_ORIGIN, origin);
    await store.writeKv(KV_SYNC_EPOCH, remoteEpoch);
    if (catchUpActive) {
      catchUpActive = false;
      options.onCatchUp?.(false);
    }
    const assetsChanged = await downloadMissingAssets(fetchImpl, origin, apiKey, store);
    result.changed = result.changed || assetsChanged;
    return result;
  } catch {
    return { ...result, ok: false };
  } finally {
    if (catchUpActive) {
      options.onCatchUp?.(false);
    }
  }
}

async function refillPool(
  fetchImpl: SyncFetch,
  origin: string,
  apiKey: string,
  installId: string,
  store: SyncStore,
): Promise<void> {
  const generator = getIdGenerator();
  const pending = generator.getState().pendingRetire;
  if (pending.length > 0) {
    const retired = await postJSON<{ retired: number[] }>(
      fetchImpl,
      origin,
      apiKey,
      '/api/sync/devices/retire',
      { installId, deviceIds: pending },
    );
    generator.acknowledgeRetired(retired.retired ?? []);
  }

  const state = generator.getState();
  const have = (state.active != null ? 1 : 0) + state.reserve.length;
  const need = Math.max(0, POOL_TARGET - have);
  if (state.reserve.length > 1 && need === 0) {
    return;
  }
  if (need === 0 && state.reserve.length > 1) {
    return;
  }
  const short = state.reserve.length <= 1;
  if (!short && need === 0) {
    return;
  }
  const wanted = Math.max(need, short ? 1 : 0);
  if (wanted <= 0) {
    return;
  }
  const existing = parseKeys(await store.readKv(KV_SYNC_ALLOCATE));
  const keys = existing.slice();
  while (keys.length < wanted) {
    keys.push(allocateKey());
  }
  await store.writeKv(KV_SYNC_ALLOCATE, JSON.stringify(keys));
  const claim = await postJSON<ClaimResponse>(fetchImpl, origin, apiKey, '/api/sync/devices/claim', {
    installId,
    deviceIds: [],
    allocateKeys: keys,
  });
  const issued = keys
    .map((key) => claim.allocated?.[key])
    .filter((id): id is number => typeof id === 'number');
  generator.addReserve(issued);
  await store.writeKv(KV_SYNC_ALLOCATE, '[]');
}

async function applyPushResult(
  store: SyncStore,
  sent: Note,
  outcome: PushResult,
  retargets: Array<{ from: NoteId; to: NoteId }>,
  persistCurrent?: () => Promise<void>,
  recover = false,
): Promise<boolean> {
  if (recover) {
    const latest = await store.getNote(sent.id);
    if (outcome.note && latest && latest.version === sent.version) {
      await store.applyRemoteNote(wireToNote(outcome.note));
      return true;
    }
    if (latest && latest.version === sent.version) {
      await store.markNoteClean(sent.id, sent.version);
      return true;
    }
    return false;
  }

  if (outcome.status === 'conflict') {
    await persistCurrent?.();
    const latest = (await store.getNote(sent.id)) ?? sent;
    const serverNote = outcome.note ? wireToNote(outcome.note) : null;
    if (isContainer(latest.kind) || (serverNote != null && isContainer(serverNote.kind))) {
      if (serverNote) {
        await mergeContainer(store, latest, serverNote);
      }
      return true;
    }
    if (!latest.deletedAt) {
      await forkNote(store, latest, latest.id, retargets);
    } else if (serverNote && !serverNote.deletedAt) {
      await forkNote(store, serverNote, null, retargets);
    }
    if (serverNote && !(latest.deletedAt && !serverNote.deletedAt)) {
      await store.applyRemoteNote(serverNote);
    }
    return true;
  }

  if (outcome.previous && outcome.note?.deletedAt) {
    const previous = wireToNote(outcome.previous);
    const latest = (await store.getNote(sent.id)) ?? sent;
    if (!latest.deletedAt && noteContentHash(latest) !== noteContentHash(previous)) {
      await forkNote(store, latest, latest.id, retargets);
    } else if (latest.deletedAt) {
      await forkNote(store, previous, null, retargets);
    }
  }

  const latest = await store.getNote(sent.id);
  if (outcome.note && latest && latest.version === sent.version) {
    await store.applyRemoteNote(wireToNote(outcome.note));
    return true;
  }
  if (latest && latest.version === sent.version) {
    await store.markNoteClean(sent.id, sent.version);
    return true;
  }
  // A newer local edit happened after this snapshot was sent. Keep that order
  // and the previous acked version so the next push still diffs against it.
  return false;
}

async function applyPulledNote(
  store: SyncStore,
  raw: WireNote,
  retargets: Array<{ from: NoteId; to: NoteId }>,
): Promise<boolean> {
  const incoming = wireToNote(raw);
  const local = await store.getNote(incoming.id);
  if (!local) {
    await store.applyRemoteNote(incoming);
    return true;
  }
  if (isContainer(local.kind) || isContainer(incoming.kind)) {
    if (local.dirty) {
      return false;
    }
    await store.applyRemoteNote(incoming);
    return true;
  }
  if (noteContentHash(local) === noteContentHash(incoming) || !local.dirty) {
    await store.applyRemoteNote(incoming);
    return true;
  }
  if (!local.deletedAt) {
    await forkNote(store, local, local.id, retargets);
    await store.applyRemoteNote(incoming);
    return true;
  }
  if (!incoming.deletedAt) {
    await forkNote(store, incoming, null, retargets);
    return true;
  }
  await store.applyRemoteNote(incoming);
  return true;
}

function isContainer(kind: Note['kind']): boolean {
  return kind === 'book' || kind === 'shelf' || kind === 'library';
}

async function mergeContainer(store: SyncStore, local: Note, serverNote: Note): Promise<void> {
  const order = mergeChildOrder([], serverNote.childOrder, local.childOrder);
  await store.applyRemoteNote({ ...serverNote, childOrder: order });
  const same =
    order.length === serverNote.childOrder.length &&
    order.every((id, index) => id === serverNote.childOrder[index]);
  if (!same) {
    await store.updateNote(serverNote.id, {
      childOrder: order,
      ackedVersion: serverNote.version,
    });
  }
}

async function forkNote(
  store: SyncStore,
  source: Note,
  retargetFrom: NoteId | null,
  retargets: Array<{ from: NoteId; to: NoteId }>,
): Promise<void> {
  if (source.kind !== 'note' && source.kind !== 'snippet') {
    return;
  }
  const content = contentWithConflictLabel(source.content);
  const copy = await store.insertNote({
    id: nextId(),
    kind: source.kind,
    parentId: source.parentId,
    title: titleFromContent(content),
    content,
    tags: [...source.tags],
    citedIn: [...source.citedIn],
    childOrder: [],
    version: 1,
    ackedVersion: 0,
    dirty: true,
    deletedAt: null,
  });
  if (retargetFrom != null) {
    retargets.push({ from: retargetFrom, to: copy.id });
  }
  if (source.parentId != null) {
    const parent = await store.getNote(source.parentId);
    if (parent && !parent.deletedAt && !parent.childOrder.includes(copy.id)) {
      await store.updateNote(parent.id, {
        childOrder: insertAfter(parent.childOrder, source.id, copy.id),
      });
    }
  }
}

function insertAfter(order: NoteId[], afterId: NoteId, id: NoteId): NoteId[] {
  if (order.includes(id)) {
    return order;
  }
  const index = order.indexOf(afterId);
  if (index < 0) {
    return [...order, id];
  }
  const next = order.slice();
  next.splice(index + 1, 0, id);
  return next;
}

type WireAsset = {
  storageKey: string;
  noteId: number;
  mime: string;
  size: number;
  sha256: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  deletedAt: string | null;
};

async function pushAssets(
  fetchImpl: SyncFetch,
  origin: string,
  apiKey: string,
  store: SyncStore,
  result: SyncRunResult,
  recover = false,
): Promise<void> {
  const dirty = await store.listDirtyAssets();
  for (const asset of dirty) {
    const bytes = asset.deletedAt ? new Uint8Array() : ((await store.readAssetBytes(asset.storageKey)) ?? new Uint8Array());
    const response = await fetchImpl(`${origin}/api/sync/assets`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'X-Storage-Key': asset.storageKey,
        'X-Note-Id': String(asset.noteId),
        'X-Version': String(asset.version),
        'X-Mime': asset.mime,
        'X-Created-At': asset.createdAt,
        'X-Updated-At': asset.updatedAt,
        ...(asset.ackedVersion > 0 ? { 'X-Base-Version': String(asset.ackedVersion) } : {}),
        ...(asset.deletedAt ? { 'X-Deleted-At': asset.deletedAt } : {}),
        ...(recover ? { 'X-Recover': '1' } : {}),
      },
      body: bytes,
    });
    if (!response.ok) {
      throw new Error('asset push failed');
    }
    const outcome = (await response.json()) as { status: string; meta?: WireAsset };
    if (!recover && outcome.status === 'conflict' && !asset.deletedAt && bytes.length > 0) {
      await rewriteAssetKey(store, asset, bytes);
      result.changed = true;
      continue;
    }
    const latest = await store.getAsset(asset.storageKey);
    if (latest && latest.version === asset.version) {
      if (outcome.meta) {
        await store.applyRemoteAsset(wireToAsset(outcome.meta));
      } else {
        await store.markAssetClean(asset.storageKey, asset.version);
      }
      result.changed = true;
    }
  }
}

async function rewriteAssetKey(store: SyncStore, asset: Asset, bytes: Uint8Array): Promise<void> {
  const newKey = buildAssetRelativeKey();
  await store.writeAssetFile(newKey, bytes, asset.noteId);
  const from = toAssetSrc(asset.storageKey);
  const to = toAssetSrc(newKey);
  const notes = await store.listNotes();
  for (const note of notes) {
    let changed = false;
    const content = mapImageSrcs(note.content, (src) => {
      if (src === from) {
        changed = true;
        return to;
      }
      return src;
    });
    if (changed && !note.deletedAt) {
      await store.updateNote(note.id, { content });
    }
  }
  await store.hardDeleteAsset(asset.storageKey);
}

async function applyPulledAsset(
  fetchImpl: SyncFetch,
  origin: string,
  apiKey: string,
  store: SyncStore,
  meta: WireAsset,
  download = true,
): Promise<boolean> {
  const incoming = wireToAsset(meta);
  if (download && !incoming.deletedAt && meta.sha256) {
    const local = await store.readAssetBytes(meta.storageKey);
    const localHash = local ? sha256Hex(local) : '';
    const row = await store.getAsset(meta.storageKey);
    if (local && localHash !== meta.sha256 && row?.dirty) {
      await rewriteAssetKey(store, row, local);
    } else if (localHash !== meta.sha256) {
      const response = await fetchImpl(`${origin}/api/sync/assets/${meta.storageKey}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!response.ok) {
        throw new Error('asset download failed');
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      await store.writeAssetFile(meta.storageKey, bytes, incoming.noteId);
    }
  }
  await store.applyRemoteAsset(incoming);
  return true;
}

async function downloadMissingAssets(
  fetchImpl: SyncFetch,
  origin: string,
  apiKey: string,
  store: SyncStore,
): Promise<boolean> {
  let changed = false;
  const assets = await store.listAssets();
  for (const asset of assets) {
    if (asset.deletedAt) {
      continue;
    }
    const local = await store.readAssetBytes(asset.storageKey);
    if (local && (asset.size <= 0 || local.byteLength === asset.size)) {
      continue;
    }
    try {
      const response = await fetchImpl(`${origin}/api/sync/assets/${asset.storageKey}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!response.ok) {
        continue;
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      await store.writeAssetFile(asset.storageKey, bytes, asset.noteId);
      await store.applyRemoteAsset(asset);
      changed = true;
    } catch {
      /* keep the placeholder; a later cycle can retry */
    }
  }
  return changed;
}

function wireToAsset(meta: WireAsset): Asset {
  return {
    storageKey: meta.storageKey,
    noteId: meta.noteId,
    mime: meta.mime || 'image/jpeg',
    size: meta.size,
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
    version: meta.version,
    ackedVersion: meta.version,
    dirty: false,
    deletedAt: meta.deletedAt,
  };
}

function wireToNote(raw: WireNote): Note {
  return {
    id: raw.id,
    kind: raw.kind,
    parentId: raw.parentId,
    title: raw.title,
    content: raw.content ?? { type: 'doc', content: [{ type: 'paragraph' }] },
    tags: raw.tags ?? [],
    citedIn: raw.citedIn ?? [],
    childOrder: raw.childOrder ?? [],
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    version: raw.version,
    ackedVersion: raw.version,
    dirty: false,
    deletedAt: raw.deletedAt ?? null,
  };
}

function toPushItem(note: Note): unknown {
  return {
    id: note.id,
    baseVersion: note.ackedVersion > 0 ? note.ackedVersion : null,
    version: note.version,
    note: {
      id: note.id,
      kind: note.kind,
      parentId: note.parentId,
      title: note.title,
      content: note.content,
      tags: note.tags,
      citedIn: note.citedIn,
      childOrder: note.childOrder,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      version: note.version,
      deletedAt: note.deletedAt,
    },
  };
}

/** Local order is the spine. Server-only ids are inserted beside their old neighbor. */
function mergeChildOrder(base: NoteId[], server: NoteId[], local: NoteId[]): NoteId[] {
  const inBase = new Set(base);
  const inServer = new Set(server);
  const deleted = new Set<NoteId>();
  for (const id of inBase) {
    if (!inServer.has(id) || !local.includes(id)) {
      deleted.add(id);
    }
  }

  const seen = new Set<NoteId>();
  const spine: NoteId[] = [];
  for (const id of local) {
    if (deleted.has(id) || seen.has(id)) {
      continue;
    }
    seen.add(id);
    spine.push(id);
  }
  for (const id of server) {
    if (seen.has(id) || deleted.has(id) || inBase.has(id)) {
      continue;
    }
    insertByNeighbor(spine, server, id);
    seen.add(id);
  }
  return spine;
}

function insertByNeighbor(spine: NoteId[], server: NoteId[], id: NoteId): void {
  const pos = server.indexOf(id);
  for (let i = pos - 1; i >= 0; i -= 1) {
    const at = spine.indexOf(server[i]!);
    if (at >= 0) {
      spine.splice(at + 1, 0, id);
      return;
    }
  }
  for (let i = pos + 1; i < server.length; i += 1) {
    const at = spine.indexOf(server[i]!);
    if (at >= 0) {
      spine.splice(at, 0, id);
      return;
    }
  }
  spine.push(id);
}

function numberKeyMap(mapping: Record<string, number> | undefined): Record<number, number> {
  const out: Record<number, number> = {};
  if (!mapping) {
    return out;
  }
  for (const [key, value] of Object.entries(mapping)) {
    const id = Number(key);
    if (Number.isInteger(id) && Number.isInteger(value)) {
      out[id] = value;
    }
  }
  return out;
}

async function ensureInstallId(store: SyncStore): Promise<string> {
  const existing = await store.readKv(KV_INSTALL_ID);
  if (existing && existing.length >= 8) {
    return existing;
  }
  const created = randomId();
  await store.writeKv(KV_INSTALL_ID, created);
  return created;
}

function parseKeys(raw: string | null): string[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return [];
  }
}

function allocateKey(): string {
  const uuid = randomId();
  return `pool${uuid.replace(/-/g, '')}`;
}

function randomId(): string {
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return cryptoApi?.randomUUID?.() ?? `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

function defaultFetch(): SyncFetch {
  const fetchFn = (globalThis as { fetch?: SyncFetch }).fetch;
  if (!fetchFn) {
    throw new Error('fetch unavailable');
  }
  return fetchFn;
}

async function postJSON<T>(
  fetchImpl: SyncFetch,
  origin: string,
  apiKey: string,
  path: string,
  body: unknown,
): Promise<T> {
  const response = await fetchImpl(`${origin}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`sync ${path} ${response.status}`);
  }
  return (await response.json()) as T;
}

async function getJSON<T>(
  fetchImpl: SyncFetch,
  origin: string,
  apiKey: string,
  path: string,
): Promise<T> {
  const response = await fetchImpl(`${origin}${path}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) {
    throw new Error(`sync ${path} ${response.status}`);
  }
  return (await response.json()) as T;
}
