import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import {
  LIBRARY_NOTE_ID,
  SnowflakeIdGenerator,
  applyDeviceRemap,
  canonicalJSON,
  createMemoryIdStateStore,
  emptyDoc,
  encodeId,
  migrateDatabase,
  noteContentHash,
  remapRecords,
  runSync,
  sha256Hex,
  SqliteNoteRepository,
} from '../dist/index.js';

test('sha256 and canonical json match the sync server', () => {
  const text = canonicalJSON({
    childOrder: [],
    citedIn: [],
    content: { type: 'doc' },
    deletedAt: null,
    kind: 'note',
    parentId: null,
    tags: [],
    title: 'Hi',
  });
  assert.equal(
    text,
    '{"childOrder":[],"citedIn":[],"content":{"type":"doc"},"deletedAt":null,"kind":"note","parentId":null,"tags":[],"title":"Hi"}',
  );
  assert.equal(sha256Hex(new TextEncoder().encode('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const hash = noteContentHash({
    kind: 'note',
    parentId: null,
    title: 'Hi',
    content: { type: 'doc' },
    tags: [],
    citedIn: [],
    childOrder: [],
    deletedAt: null,
  });
  assert.equal(hash.length, 64);
});

test('remap rewrites references and leaves the library id', () => {
  const shelf = encodeId(100, 4, 1);
  const book = encodeId(100, 4, 2);
  const mapped = remapRecords(
    [
      {
        id: LIBRARY_NOTE_ID,
        kind: 'library',
        parentId: null,
        title: 'Library',
        content: emptyDoc,
        tags: [],
        citedIn: [],
        childOrder: [shelf],
        createdAt: 't',
        updatedAt: 't',
        version: 1,
        ackedVersion: 0,
        dirty: true,
        deletedAt: null,
      },
      {
        id: shelf,
        kind: 'shelf',
        parentId: null,
        title: 'Shelf',
        content: emptyDoc,
        tags: [],
        citedIn: [book],
        childOrder: [book],
        createdAt: 't',
        updatedAt: 't',
        version: 2,
        ackedVersion: 0,
        dirty: true,
        deletedAt: null,
      },
    ],
    [
      {
        storageKey: '2020/01/02/0123456789abcdef.jpg',
        noteId: book,
        mime: 'image/jpeg',
        size: 3,
        createdAt: 't',
        updatedAt: 't',
        version: 1,
        ackedVersion: 0,
        dirty: true,
        deletedAt: null,
      },
    ],
    { 4: 9 },
  );
  assert.equal(mapped.notes[0].id, LIBRARY_NOTE_ID);
  assert.equal(mapped.notes[0].childOrder[0], encodeId(100, 9, 1));
  assert.equal(mapped.notes[1].id, encodeId(100, 9, 1));
  assert.equal(mapped.notes[1].citedIn[0], encodeId(100, 9, 2));
  assert.equal(mapped.assets[0].noteId, encodeId(100, 9, 2));
});

function driverFor(db) {
  return {
    async exec(sql) {
      db.exec(sql);
    },
    async get(sql, params = []) {
      return db.prepare(sql).get(...params);
    },
    async all(sql, params = []) {
      return db.prepare(sql).all(...params);
    },
    async run(sql, params = []) {
      const result = db.prepare(sql).run(...params);
      return { changes: Number(result.changes ?? 0) };
    },
  };
}

test('markClean ignores a newer version and applyRemote writes tombstones', async () => {
  const db = new DatabaseSync(':memory:');
  const driver = driverFor(db);
  await migrateDatabase(driver);
  const notes = new SqliteNoteRepository(driver);
  const note = await notes.create({ id: 50, title: 'A', content: emptyDoc });
  await notes.update(note.id, { title: 'B' });
  const edited = await notes.get(note.id);
  await notes.markClean([{ id: note.id, version: edited.version - 1 }]);
  const stillDirty = await notes.get(note.id);
  assert.equal(stillDirty.dirty, true);
  await notes.markClean([{ id: note.id, version: edited.version }]);
  const clean = await notes.get(note.id);
  assert.equal(clean.dirty, false);
  assert.equal(clean.ackedVersion, edited.version);

  await notes.applyRemote({
    ...clean,
    deletedAt: '2020-01-01T00:00:00Z',
    version: clean.version + 1,
    dirty: true,
    ackedVersion: 0,
  });
  assert.equal(await notes.get(note.id), null);
  const tombstone = await notes.get(note.id, { includeDeleted: true });
  assert.equal(tombstone.deletedAt, '2020-01-01T00:00:00Z');
  assert.equal(tombstone.dirty, false);
});

test('markForResync queues rows without changing version or updatedAt', async () => {
  const db = new DatabaseSync(':memory:');
  const driver = driverFor(db);
  await migrateDatabase(driver);
  const notes = new SqliteNoteRepository(driver);
  const note = await notes.create({ id: 51, title: 'A', content: emptyDoc });
  await notes.markClean([{ id: note.id, version: note.version }]);
  const before = await notes.get(note.id);
  await notes.markForResync();
  const after = await notes.get(note.id);
  assert.equal(after.dirty, true);
  assert.equal(after.ackedVersion, 0);
  assert.equal(after.version, before.version);
  assert.equal(after.updatedAt, before.updatedAt);
  assert.equal(after.title, before.title);
});

test('applyDeviceRemap persists id changes', async () => {
  const db = new DatabaseSync(':memory:');
  const driver = driverFor(db);
  await migrateDatabase(driver);
  const notes = new SqliteNoteRepository(driver);
  const shelf = encodeId(80, 3, 1);
  const library = await notes.get(LIBRARY_NOTE_ID);
  await notes.update(library.id, { childOrder: [shelf] });
  await notes.create({ id: shelf, kind: 'shelf', title: 'S', content: emptyDoc, parentId: null });
  const map = await applyDeviceRemap(driver, { 3: 8 });
  assert.equal(map[shelf], encodeId(80, 8, 1));
  const reloaded = await notes.get(LIBRARY_NOTE_ID);
  assert.equal(reloaded.childOrder[0], encodeId(80, 8, 1));
  assert.equal(await notes.get(encodeId(80, 8, 1)).then((note) => note?.title), 'S');
});

test('clock rollback keeps ids unique when the reserve is empty', () => {
  const gen = new SnowflakeIdGenerator({
    store: createMemoryIdStateStore({
      active: 1,
      reserve: [],
      lastTimestamp: -1,
      lastSequence: 0,
      pendingRetire: [],
    }),
    allocator: { claim: async () => [], retire: async () => undefined },
  });
  const first = gen.nextId(1_700_000_000_000);
  const second = gen.nextId(1_700_000_000_000 - 60_000);
  assert.notEqual(first, second);
  assert.equal(gen.getState().active, 1);
  assert.deepEqual(gen.getState().pendingRetire, []);
});

test('large rollback rotates to a reserve id', () => {
  const gen = new SnowflakeIdGenerator({
    store: createMemoryIdStateStore({
      active: 1,
      reserve: [2],
      lastTimestamp: -1,
      lastSequence: 0,
      pendingRetire: [],
    }),
    allocator: { claim: async () => [], retire: async () => undefined },
  });
  gen.nextId(1_700_000_000_000);
  gen.nextId(1_700_000_000_000 - 60_000);
  assert.equal(gen.getState().active, 2);
  assert.deepEqual(gen.getState().pendingRetire, [1]);
});

test('small rollback does not change the device id', () => {
  const gen = new SnowflakeIdGenerator({
    store: createMemoryIdStateStore({
      active: 4,
      reserve: [5],
      lastTimestamp: -1,
      lastSequence: 0,
      pendingRetire: [],
    }),
    allocator: { claim: async () => [], retire: async () => undefined },
  });
  gen.nextId(1_700_000_000_000);
  gen.nextId(1_700_000_000_000 - 3_000);
  assert.equal(gen.getState().active, 4);
  assert.deepEqual(gen.getState().pendingRetire, []);
});

test('failed retire keeps the pending list and success refills the reserve', async () => {
  let allow = false;
  const gen = new SnowflakeIdGenerator({
    store: createMemoryIdStateStore({
      active: 1,
      reserve: [2],
      lastTimestamp: 10,
      lastSequence: 0,
      pendingRetire: [3],
    }),
    poolTargetSize: 3,
    allocator: {
      claim: async (count) => (allow ? [9].slice(0, count) : []),
      retire: async () => {
        if (!allow) {
          throw new Error('offline');
        }
      },
    },
  });
  await assert.rejects(() => gen.sync());
  assert.deepEqual(gen.getState().pendingRetire, [3]);
  allow = true;
  await gen.sync();
  assert.deepEqual(gen.getState().pendingRetire, []);
  assert.ok(gen.getState().reserve.includes(9));
});

test('bound generator does not clear pending retire on sync', async () => {
  const gen = new SnowflakeIdGenerator({
    store: createMemoryIdStateStore({
      active: 7,
      reserve: [],
      lastTimestamp: 10,
      lastSequence: 0,
      pendingRetire: [6],
    }),
    localPoolSync: false,
    allocator: {
      claim: async () => {
        throw new Error('should not claim');
      },
      retire: async () => undefined,
    },
  });
  await gen.sync();
  assert.deepEqual(gen.getState().pendingRetire, [6]);
});

test('sync without a server does nothing and a failed request leaves the cursor', async () => {
  const kv = new Map();
  const store = {
    async readKv(key) {
      return kv.has(key) ? kv.get(key) : null;
    },
    async writeKv(key, value) {
      kv.set(key, value);
    },
    async listNotes() {
      return [];
    },
    async getNote() {
      return null;
    },
    async insertNote() {
      throw new Error('no');
    },
    async updateNote() {
      throw new Error('no');
    },
    async applyRemoteNote() {},
    async markNoteClean() {},
    async markForResync() {},
    async remapDevices() {},
    async listDirtyAssets() {
      return [];
    },
    async listAssets() {
      return [];
    },
    async getAsset() {
      return null;
    },
    async applyRemoteAsset() {},
    async markAssetClean() {},
    async readAssetBytes() {
      return null;
    },
    async writeAssetFile() {},
    async hardDeleteAsset() {},
  };
  const skipped = await runSync({
    store,
    getSettings: () => ({ serverUrl: '', apiKey: '' }),
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  assert.equal(skipped.skipped, true);
  assert.equal(skipped.ok, true);

  const failed = await runSync({
    store,
    getSettings: () => ({ serverUrl: 'https://notes.example', apiKey: 'secret' }),
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  assert.equal(failed.ok, false);
  assert.equal(kv.get('syncCursor'), undefined);
});
