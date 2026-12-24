import assert from 'node:assert/strict';
import test from 'node:test';
import {
  emptyDoc,
  noteEditedSincePublish,
  publishNote,
  PublishRequestError,
  removeAfterUnpublish,
} from '../dist/index.js';

function note(id, parentId, dirty = false) {
  return {
    id,
    kind: 'note',
    parentId,
    title: '一篇',
    content: emptyDoc,
    tags: [],
    citedIn: [],
    childOrder: [],
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
    version: 1,
    ackedVersion: 1,
    dirty,
    deletedAt: null,
  };
}

function storeWith(current) {
  const kv = new Map();
  return {
    async readKv(key) {
      return kv.has(key) ? kv.get(key) : null;
    },
    async writeKv(key, value) {
      kv.set(key, value);
    },
    async listNotes() {
      return [current];
    },
    async getNote(id) {
      return id === current.id ? current : null;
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

test('publish waits for sync and sends the chosen category', async () => {
  const calls = [];
  let chose = 0;
  const result = await publishNote({
    noteId: 20,
    store: storeWith(note(20, 10)),
    getSettings: () => ({ serverUrl: 'https://notes.example', apiKey: 'secret' }),
    chooseCategory: async () => {
      chose += 1;
      return 7;
    },
    fetchImpl: async (url, init) => {
      calls.push({ url, body: init?.body });
      if (String(url).endsWith('/api/sync/posts/publish')) {
        return jsonResponse(200, { noteId: 20, bookId: 10 });
      }
      if (String(url).includes('/api/sync/posts?bookId=')) {
        return jsonResponse(200, { posts: [] });
      }
      if (String(url).endsWith('/api/sync/blog/categories')) {
        return jsonResponse(200, { categories: [{ id: 7, name: '随笔', sortOrder: 0 }] });
      }
      if (String(url).includes('/api/sync/state')) {
        return jsonResponse(200, { syncEpoch: 'epoch-1', noteMaxSeq: 1000, assetMaxSeq: 1000 });
      }
      if (String(url).includes('/api/sync/pull')) {
        return jsonResponse(200, { notes: [], noteCursor: 0, assets: [], assetCursor: 0 });
      }
      if (String(url).includes('/api/sync/devices/')) {
        return jsonResponse(200, { mapping: {}, allocated: {}, retired: [] });
      }
      return jsonResponse(200, { results: [] });
    },
  });
  assert.deepEqual(result, { noteId: 20, bookId: 10 });
  assert.equal(chose, 1);
  const publish = calls.find((call) => String(call.url).endsWith('/api/sync/posts/publish'));
  const syncCall = calls.find((call) => String(call.url).includes('/api/sync/') && !String(call.url).includes('/posts'));
  assert.ok(syncCall);
  assert.ok(publish);
  assert.ok(calls.indexOf(syncCall) < calls.indexOf(publish));
  assert.deepEqual(JSON.parse(publish.body), { noteId: 20, bookId: 10, categoryId: 7 });
});

test('a book that already has a post skips the category picker', async () => {
  let chose = 0;
  let publishedBody = null;
  await publishNote({
    noteId: 21,
    store: storeWith(note(21, 10)),
    getSettings: () => ({ serverUrl: 'https://notes.example/', apiKey: 'secret' }),
    chooseCategory: async () => {
      chose += 1;
      return 7;
    },
    fetchImpl: async (url, init) => {
      if (String(url).endsWith('/api/sync/posts/publish')) {
        publishedBody = JSON.parse(String(init?.body));
        return jsonResponse(200, { noteId: 21, bookId: 10 });
      }
      if (String(url).includes('/api/sync/posts?bookId=')) {
        return jsonResponse(200, { posts: [{ noteId: 20, updatedAt: '2020-01-01T00:00:00Z' }] });
      }
      if (String(url).includes('/api/sync/state')) {
        return jsonResponse(200, { syncEpoch: 'epoch-1', noteMaxSeq: 1000, assetMaxSeq: 1000 });
      }
      if (String(url).includes('/api/sync/pull')) {
        return jsonResponse(200, { notes: [], noteCursor: 0, assets: [], assetCursor: 0 });
      }
      if (String(url).includes('/api/sync/devices/')) {
        return jsonResponse(200, { mapping: {}, allocated: {}, retired: [] });
      }
      return jsonResponse(200, { results: [] });
    },
  });
  assert.equal(chose, 0);
  assert.deepEqual(publishedBody, { noteId: 21, bookId: 10 });
});

test('a failed sync does not publish', async () => {
  const calls = [];
  await assert.rejects(
    () =>
      publishNote({
        noteId: 20,
        store: storeWith(note(20, 10)),
        getSettings: () => ({ serverUrl: 'https://notes.example', apiKey: 'secret' }),
        fetchImpl: async (url) => {
          calls.push(String(url));
          throw new Error('offline');
        },
      }),
    (error) => error instanceof PublishRequestError && error.code === 'sync_failed',
  );
  assert.equal(calls.some((url) => url.endsWith('/api/sync/posts/publish')), false);
});

test('a failed unpublish does not delete the local note', async () => {
  let removed = false;
  await assert.rejects(
    () =>
      removeAfterUnpublish({
        noteId: 20,
        store: storeWith(note(20, 10)),
        getSettings: () => ({ serverUrl: 'https://notes.example', apiKey: 'secret' }),
        removeLocal: async () => {
          removed = true;
        },
        fetchImpl: async () => jsonResponse(500, { error: 'post request failed' }),
      }),
    (error) => error instanceof PublishRequestError,
  );
  assert.equal(removed, false);
});

test('edited-since-publish compares parsed times', () => {
  assert.equal(noteEditedSincePublish('2020-01-01T00:00:00.500Z', '2020-01-01T00:00:00Z'), true);
  assert.equal(noteEditedSincePublish('2020-01-01T00:00:00.000Z', '2020-01-01T00:00:01Z'), false);
});
