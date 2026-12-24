import assert from 'node:assert/strict';
import test from 'node:test';
import {
  publishNote,
  PublishRequestError,
  runSync,
  titleFromContent,
} from '../dist/index.js';

function doc(text, block = 'heading') {
  return {
    type: 'doc',
    content: [{ type: block, content: [{ type: 'text', text }] }],
  };
}

function makeNote(partial) {
  return {
    tags: [],
    citedIn: [],
    childOrder: [],
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
    version: 1,
    ackedVersion: 0,
    dirty: false,
    deletedAt: null,
    ...partial,
  };
}

function memoryStore(seed) {
  const notes = seed.map((note) => ({ ...note, childOrder: [...note.childOrder] }));
  const kv = new Map([['syncOrigin', 'https://notes.example']]);
  const find = (id) => notes.find((note) => note.id === id) ?? null;
  return {
    notes,
    async readKv(key) {
      return kv.has(key) ? kv.get(key) : null;
    },
    async writeKv(key, value) {
      kv.set(key, value);
    },
    async listNotes() {
      return notes.map((note) => ({ ...note, childOrder: [...note.childOrder] }));
    },
    async getNote(id) {
      const note = find(id);
      return note ? { ...note, childOrder: [...note.childOrder] } : null;
    },
    async insertNote(input) {
      const note = makeNote({
        id: input.id,
        kind: input.kind ?? 'note',
        parentId: input.parentId ?? null,
        title: input.title ?? '',
        content: input.content,
        tags: input.tags ?? [],
        citedIn: input.citedIn ?? [],
        childOrder: input.childOrder ?? [],
        version: input.version ?? 1,
        ackedVersion: input.ackedVersion ?? 0,
        dirty: input.dirty ?? true,
        deletedAt: input.deletedAt ?? null,
      });
      notes.push(note);
      return { ...note, childOrder: [...note.childOrder] };
    },
    async updateNote(id, patch) {
      const note = find(id);
      if (!note) {
        throw new Error('missing');
      }
      const remoteApply = patch.version !== undefined && patch.dirty === false;
      if (patch.childOrder) {
        note.childOrder = [...patch.childOrder];
      }
      if (patch.title !== undefined) {
        note.title = patch.title;
      }
      if (patch.content !== undefined) {
        note.content = patch.content;
      }
      note.version = patch.version !== undefined ? patch.version : note.version + 1;
      note.dirty = patch.dirty !== undefined ? patch.dirty : true;
      note.ackedVersion =
        patch.ackedVersion !== undefined
          ? patch.ackedVersion
          : remoteApply
            ? note.version
            : note.ackedVersion;
      if (patch.deletedAt !== undefined) {
        note.deletedAt = patch.deletedAt;
      }
      return { ...note, childOrder: [...note.childOrder] };
    },
    async applyRemoteNote(incoming) {
      const note = find(incoming.id);
      const stored = {
        ...incoming,
        childOrder: [...incoming.childOrder],
        dirty: false,
        ackedVersion: incoming.version,
      };
      if (note) {
        Object.assign(note, stored);
      } else {
        notes.push(stored);
      }
    },
    async markNoteClean(id, version) {
      const note = find(id);
      if (note && note.version === version) {
        note.dirty = false;
        note.ackedVersion = version;
      }
    },
    async markForResync() {
      for (const note of notes) {
        note.dirty = true;
        note.ackedVersion = 0;
      }
    },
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
}

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    },
    async arrayBuffer() {
      return new ArrayBuffer(0);
    },
  };
}

function wire(note, version = note.version) {
  return {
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
    version,
    deletedAt: note.deletedAt,
  };
}

function syncFetch(onPush) {
  return async (url, init) => {
    const path = String(url);
    if (path.endsWith('/api/sync/push')) {
      const body = JSON.parse(String(init?.body));
      return jsonResponse(200, { results: onPush(body) });
    }
    if (path.includes('/api/sync/state')) {
      return jsonResponse(200, { syncEpoch: 'epoch-1', noteMaxSeq: 1000, assetMaxSeq: 1000 });
    }
    if (path.includes('/api/sync/pull')) {
      return jsonResponse(200, { notes: [], noteCursor: 0, assets: [], assetCursor: 0 });
    }
    if (path.includes('/api/sync/devices/')) {
      return jsonResponse(200, { mapping: {}, allocated: {}, retired: [] });
    }
    return jsonResponse(200, {});
  };
}

const settings = () => ({ serverUrl: 'https://notes.example', apiKey: 'secret' });

test('a conflict copy sits under the article and keeps the suffix in the heading', async () => {
  const book = makeNote({
    id: 10,
    kind: 'book',
    parentId: null,
    title: '书',
    content: doc('书'),
    childOrder: [20, 21],
    version: 2,
    ackedVersion: 1,
    dirty: true,
  });
  const article = makeNote({
    id: 20,
    kind: 'note',
    parentId: 10,
    title: '本地',
    content: doc('本地'),
    version: 3,
    ackedVersion: 1,
    dirty: true,
  });
  const later = makeNote({
    id: 21,
    kind: 'note',
    parentId: 10,
    title: '后一篇',
    content: doc('后一篇'),
    version: 1,
    ackedVersion: 1,
  });
  const store = memoryStore([article, book, later]);
  const pushes = [];
  await runSync({
    store,
    getSettings: settings,
    fetchImpl: syncFetch((body) => {
      pushes.push(body);
      return body.notes.map((item) => {
        if (item.id === 20) {
          return {
            id: 20,
            status: 'conflict',
            version: 1,
            note: wire({ ...article, title: '服务器', content: doc('服务器'), version: 1, dirty: false, ackedVersion: 1 }, 1),
          };
        }
        return { id: item.id, status: 'accepted', version: item.version, note: { ...item.note, version: item.version } };
      });
    }),
  });

  const books = store.notes.filter((note) => note.kind === 'book');
  assert.equal(books.length, 1);
  const copy = store.notes.find((note) => note.kind === 'note' && note.id !== 20 && note.id !== 21);
  assert.ok(copy);
  assert.equal(copy.title, '本地（冲突）');
  assert.equal(titleFromContent(copy.content), '本地（冲突）');
  assert.deepEqual(books[0].childOrder, [20, copy.id, 21]);
  assert.equal(books[0].ackedVersion, 1);

  pushes.length = 0;
  await runSync({
    store,
    getSettings: settings,
    fetchImpl: syncFetch((body) => {
      pushes.push(body);
      return body.notes.map((item) => ({
        id: item.id,
        status: 'accepted',
        version: item.version,
        note: { ...item.note, version: item.version },
      }));
    }),
  });
  const bookPush = pushes[0].notes.find((item) => item.id === 10);
  assert.equal(bookPush.baseVersion, 1);
});

test('a conflicting book merges children instead of cloning itself', async () => {
  const book = makeNote({
    id: 10,
    kind: 'book',
    parentId: 5,
    title: '书',
    content: doc('书'),
    childOrder: [20, 21],
    version: 4,
    ackedVersion: 1,
    dirty: true,
  });
  const shelf = makeNote({
    id: 5,
    kind: 'shelf',
    parentId: null,
    title: '架',
    content: doc('架'),
    childOrder: [10],
    version: 1,
    ackedVersion: 1,
  });
  const store = memoryStore([
    shelf,
    book,
    makeNote({ id: 20, kind: 'note', parentId: 10, title: '甲', content: doc('甲'), version: 1, ackedVersion: 1 }),
    makeNote({ id: 21, kind: 'note', parentId: 10, title: '乙', content: doc('乙'), version: 1, ackedVersion: 1 }),
  ]);
  const pushes = [];
  await runSync({
    store,
    getSettings: settings,
    fetchImpl: syncFetch((body) => {
      pushes.push(body);
      return body.notes.map((item) => ({
        id: 10,
        status: 'conflict',
        version: 2,
        note: wire(
          {
            ...book,
            title: '服务器的书',
            content: doc('服务器的书'),
            childOrder: [20, 22],
            version: 2,
          },
          2,
        ),
      }));
    }),
  });
  assert.equal(store.notes.filter((note) => note.kind === 'book').length, 1);
  assert.equal(store.notes.filter((note) => note.kind === 'shelf').length, 1);
  assert.deepEqual(store.notes.find((note) => note.id === 10).childOrder, [20, 22, 21]);
  assert.equal(store.notes.find((note) => note.id === 10).ackedVersion, 2);
  assert.equal(store.notes.find((note) => note.id === 10).title, '服务器的书');

  await runSync({
    store,
    getSettings: settings,
    fetchImpl: syncFetch((body) => {
      pushes.push(body);
      return body.notes.map((item) => ({
        id: item.id,
        status: 'accepted',
        version: item.version,
        note: { ...item.note, version: item.version },
      }));
    }),
  });
  const again = pushes.at(-1).notes.find((item) => item.id === 10);
  assert.equal(again.baseVersion, 2);
});

test('a conflicting reorder keeps local order and inserts the server-only id', async () => {
  const book = makeNote({
    id: 10,
    kind: 'book',
    parentId: 5,
    title: '书',
    content: doc('书'),
    childOrder: [21, 20],
    version: 4,
    ackedVersion: 1,
    dirty: true,
  });
  const store = memoryStore([book]);
  await runSync({
    store,
    getSettings: settings,
    fetchImpl: syncFetch(() => [
      {
        id: 10,
        status: 'conflict',
        version: 2,
        note: wire(
          {
            ...book,
            title: '服务器的书',
            childOrder: [20, 22],
            version: 2,
          },
          2,
        ),
      },
    ]),
  });
  const saved = store.notes.find((note) => note.id === 10);
  assert.deepEqual(saved.childOrder, [21, 20, 22]);
  assert.equal(saved.title, '服务器的书');
});

test('a container edited during push keeps its order and acked version', async () => {
  const book = makeNote({
    id: 10,
    kind: 'book',
    parentId: null,
    title: '书',
    content: doc('书'),
    childOrder: [21, 20],
    version: 3,
    ackedVersion: 1,
    dirty: true,
  });
  const store = memoryStore([book]);
  await runSync({
    store,
    getSettings: settings,
    fetchImpl: syncFetch((body) => {
      const note = store.notes.find((item) => item.id === 10);
      note.version = 4;
      note.childOrder = [20, 21];
      return body.notes.map((item) => ({
        id: item.id,
        status: 'accepted',
        version: 2,
        note: { ...item.note, childOrder: [20, 22], version: 2 },
      }));
    }),
  });
  const saved = store.notes.find((note) => note.id === 10);
  assert.deepEqual(saved.childOrder, [20, 21]);
  assert.equal(saved.ackedVersion, 1);
  assert.equal(saved.version, 4);
  assert.equal(saved.dirty, true);
});

test('publish stops when the article is retargeted to a conflict copy', async () => {
  const book = makeNote({
    id: 10,
    kind: 'book',
    parentId: null,
    title: '书',
    content: doc('书'),
    childOrder: [20],
    version: 1,
    ackedVersion: 1,
  });
  const article = makeNote({
    id: 20,
    kind: 'note',
    parentId: 10,
    title: '本地',
    content: doc('本地'),
    version: 3,
    ackedVersion: 1,
    dirty: true,
  });
  const store = memoryStore([book, article]);
  const calls = [];
  await assert.rejects(
    () =>
      publishNote({
        noteId: 20,
        store,
        getSettings: settings,
        fetchImpl: async (url, init) => {
          calls.push(String(url));
          return syncFetch((body) =>
            body.notes.map((item) => ({
              id: item.id,
              status: 'conflict',
              version: 1,
              note: wire({ ...article, title: '服务器', content: doc('服务器'), version: 1 }, 1),
            })),
          )(url, init);
        },
      }),
    (error) => error instanceof PublishRequestError && error.code === 'conflict',
  );
  assert.equal(calls.some((url) => url.endsWith('/api/sync/posts/publish')), false);
});

async function recoverStore(seed, kvEntries) {
  const store = memoryStore(seed);
  for (const [key, value] of kvEntries) {
    await store.writeKv(key, value);
  }
  return store;
}

test('a cursor past the server history requeues clean notes and does not fork', async () => {
  const article = makeNote({
    id: 20,
    kind: 'note',
    parentId: 10,
    title: '本地',
    content: doc('本地'),
    version: 4,
    ackedVersion: 4,
    dirty: false,
    updatedAt: '2020-01-04T00:00:00.000Z',
  });
  const store = await recoverStore([article], [
    ['syncCursor', '17'],
    ['assetSyncCursor', '3'],
    ['syncEpoch', 'epoch-old'],
  ]);
  const pushes = [];
  await runSync({
    store,
    getSettings: settings,
    fetchImpl: async (url, init) => {
      const path = String(url);
      if (path.includes('/api/sync/state')) {
        return jsonResponse(200, { syncEpoch: 'epoch-new', noteMaxSeq: 9, assetMaxSeq: 3 });
      }
      if (path.endsWith('/api/sync/push')) {
        const body = JSON.parse(String(init?.body));
        pushes.push(body);
        return jsonResponse(200, {
          results: body.notes.map((item) => ({
            id: item.id,
            status: 'accepted',
            version: item.version,
            note: item.note,
          })),
        });
      }
      if (path.includes('/api/sync/pull')) {
        return jsonResponse(200, { notes: [], noteCursor: 9, assets: [], assetCursor: 3 });
      }
      return jsonResponse(200, {});
    },
  });
  assert.equal(pushes.length, 1);
  assert.equal(pushes[0].recover, true);
  assert.equal(pushes[0].notes[0].baseVersion, null);
  assert.equal(store.notes.length, 1);
  assert.equal(store.notes[0].title, '本地');
  assert.equal(store.notes[0].updatedAt, '2020-01-04T00:00:00.000Z');
  assert.equal(store.notes[0].version, 4);
  assert.equal(store.notes[0].dirty, false);
});

test('the first saved epoch does not requeue a clean note', async () => {
  const article = makeNote({
    id: 20,
    kind: 'note',
    parentId: 10,
    title: '本地',
    content: doc('本地'),
    version: 2,
    ackedVersion: 2,
    dirty: false,
  });
  const store = await recoverStore([article], [
    ['syncCursor', '4'],
    ['assetSyncCursor', '1'],
  ]);
  let pushed = false;
  await runSync({
    store,
    getSettings: settings,
    fetchImpl: async (url) => {
      const path = String(url);
      if (path.includes('/api/sync/state')) {
        return jsonResponse(200, { syncEpoch: 'epoch-1', noteMaxSeq: 9, assetMaxSeq: 3 });
      }
      if (path.endsWith('/api/sync/push')) {
        pushed = true;
        return jsonResponse(200, { results: [] });
      }
      if (path.includes('/api/sync/pull')) {
        return jsonResponse(200, { notes: [], noteCursor: 4, assets: [], assetCursor: 1 });
      }
      return jsonResponse(200, {});
    },
  });
  assert.equal(pushed, false);
  assert.equal(store.notes[0].dirty, false);
  assert.equal(store.notes[0].ackedVersion, 2);
});

test('changing the server requeues a clean note', async () => {
  const article = makeNote({
    id: 20,
    kind: 'note',
    parentId: 10,
    title: '本地',
    content: doc('本地'),
    version: 2,
    ackedVersion: 2,
    dirty: false,
  });
  const store = await recoverStore([article], [
    ['syncOrigin', 'https://old.example'],
    ['syncEpoch', 'epoch-old'],
    ['syncCursor', '4'],
  ]);
  const pushes = [];
  await runSync({
    store,
    getSettings: settings,
    fetchImpl: async (url, init) => {
      const path = String(url);
      if (path.includes('/api/sync/devices/')) {
        return jsonResponse(200, { mapping: {}, allocated: {}, retired: [] });
      }
      if (path.includes('/api/sync/state')) {
        return jsonResponse(200, { syncEpoch: 'epoch-new', noteMaxSeq: 1, assetMaxSeq: 0 });
      }
      if (path.endsWith('/api/sync/push')) {
        const body = JSON.parse(String(init?.body));
        pushes.push(body);
        return jsonResponse(200, {
          results: body.notes.map((item) => ({
            id: item.id,
            status: 'accepted',
            version: item.version,
            note: item.note,
          })),
        });
      }
      if (path.includes('/api/sync/pull')) {
        return jsonResponse(200, { notes: [], noteCursor: 1, assets: [], assetCursor: 0 });
      }
      return jsonResponse(200, {});
    },
  });
  assert.equal(pushes.length, 1);
  assert.equal(pushes[0].recover, true);
  assert.equal(store.notes[0].dirty, false);
});
