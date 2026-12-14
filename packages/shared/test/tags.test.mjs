import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import {
  applyDeviceRemap,
  emptyDoc,
  encodeId,
  MemoryNoteRepository,
  NoteService,
  migrateDatabase,
  SqliteNoteRepository,
} from '../dist/index.js';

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

function tagRows(db, noteId) {
  return db
    .prepare(`SELECT pos, tag FROM note_tags WHERE note_id = ? ORDER BY pos ASC`)
    .all(noteId)
    .map((row) => ({ pos: row.pos, tag: row.tag }));
}

test('create normalizes tags and listByTag follows updated order', async () => {
  const db = new DatabaseSync(':memory:');
  const notes = new SqliteNoteRepository(driverFor(db));
  await migrateDatabase(driverFor(db));
  const older = await notes.create({
    id: 11,
    title: 'Older',
    content: emptyDoc,
    tags: ['  随笔 ', '', '随笔', '日志'],
  });
  assert.deepEqual(older.tags, ['随笔', '日志']);
  assert.deepEqual(tagRows(db, older.id), [
    { pos: 0, tag: '随笔' },
    { pos: 1, tag: '日志' },
  ]);

  const newer = await notes.create({
    id: 12,
    title: 'Newer',
    content: emptyDoc,
    tags: ['随笔'],
  });
  const listed = await notes.listByTag('随笔');
  assert.deepEqual(
    listed.map((note) => note.id),
    [newer.id, older.id],
  );
  assert.deepEqual(await notes.tagCounts(), [
    { tag: '随笔', count: 2 },
    { tag: '日志', count: 1 },
  ]);

  const updated = await notes.update(older.id, { tags: ['日志', ' 日志 ', '草稿'] });
  assert.deepEqual(updated.tags, ['日志', '草稿']);
  assert.deepEqual(tagRows(db, older.id), [
    { pos: 0, tag: '日志' },
    { pos: 1, tag: '草稿' },
  ]);
  assert.deepEqual(
    (await notes.listByTag('随笔')).map((note) => note.id),
    [newer.id],
  );
});

test('remove and remote tombstone clear the tag index', async () => {
  const db = new DatabaseSync(':memory:');
  const driver = driverFor(db);
  await migrateDatabase(driver);
  const notes = new SqliteNoteRepository(driver);
  const live = await notes.create({ id: 21, title: 'Live', content: emptyDoc, tags: ['随笔'] });
  const remote = await notes.create({ id: 22, title: 'Remote', content: emptyDoc, tags: ['随笔'] });

  await notes.remove(live.id);
  assert.deepEqual(tagRows(db, live.id), []);
  assert.equal((await notes.listByTag('随笔')).length, 1);

  const current = await notes.get(remote.id);
  await notes.applyRemote({
    ...current,
    tags: ['远程', '远程'],
    version: current.version + 1,
    dirty: true,
    ackedVersion: 0,
  });
  const applied = await notes.get(remote.id);
  assert.deepEqual(applied.tags, ['远程', '远程']);
  assert.equal(applied.dirty, false);
  assert.deepEqual(tagRows(db, remote.id), [
    { pos: 0, tag: '远程' },
  ]);

  await notes.applyRemote({
    ...applied,
    deletedAt: '2020-01-01T00:00:00.000Z',
    version: applied.version + 1,
  });
  assert.deepEqual(tagRows(db, remote.id), []);
  assert.deepEqual(await notes.tagCounts(), []);
});

test('renameTag rewrites notes and marks them dirty', async () => {
  const db = new DatabaseSync(':memory:');
  const notes = new SqliteNoteRepository(driverFor(db));
  await migrateDatabase(driverFor(db));
  const first = await notes.create({ id: 31, title: 'A', content: emptyDoc, tags: ['旧', '留'] });
  const second = await notes.create({ id: 32, title: 'B', content: emptyDoc, tags: ['旧', '新'] });
  await notes.update(first.id, { dirty: false });
  await notes.update(second.id, { dirty: false });

  const changed = await notes.renameTag(' 旧 ', '新');
  assert.equal(changed, 2);
  const left = await notes.get(first.id);
  const right = await notes.get(second.id);
  assert.deepEqual(left.tags, ['新', '留']);
  assert.deepEqual(right.tags, ['新']);
  assert.equal(left.dirty, true);
  assert.equal(right.dirty, true);
  assert.equal(left.version > 1, true);
  assert.deepEqual(await notes.tagCounts(), [
    { tag: '新', count: 2 },
    { tag: '留', count: 1 },
  ]);
  assert.equal(await notes.renameTag('新', '新'), 0);
});

test('v5 database backfills note_tags from the json array', async () => {
  const db = new DatabaseSync(':memory:');
  const driver = driverFor(db);
  await migrateDatabase(driver);
  db.prepare(
    `INSERT INTO notes (
      id, kind, parent_id, title, content, tags, cited_in, child_order,
      created_at, updated_at, version, dirty, acked_version, deleted_at
    ) VALUES (7, 'note', NULL, 'T', '{"type":"doc"}', ?, '[]', '[]', 't', 't', 1, 0, 1, NULL)`,
  ).run(JSON.stringify(['  随笔  ', '', '随笔', '日志']));
  db.exec('DROP TABLE note_tags');
  db.exec('PRAGMA user_version = 5');
  await migrateDatabase(driver);
  assert.deepEqual(tagRows(db, 7), [
    { pos: 0, tag: '随笔' },
    { pos: 1, tag: '日志' },
  ]);
});

test('device remap keeps tag rows on the new note id', async () => {
  const db = new DatabaseSync(':memory:');
  const driver = driverFor(db);
  await migrateDatabase(driver);
  const notes = new SqliteNoteRepository(driver);
  const id = encodeId(90, 3, 1);
  await notes.create({ id, kind: 'note', title: 'Tagged', content: emptyDoc, tags: ['随笔'] });
  const map = await applyDeviceRemap(driver, { 3: 8 });
  const nextId = encodeId(90, 8, 1);
  assert.equal(map[id], nextId);
  assert.deepEqual(tagRows(db, nextId), [{ pos: 0, tag: '随笔' }]);
  assert.deepEqual(tagRows(db, id), []);
  assert.equal((await notes.listByTag('随笔'))[0].id, nextId);
});

test('memory repository matches tag queries', async () => {
  const notes = new MemoryNoteRepository();
  await notes.create({ id: 41, title: 'A', content: emptyDoc, tags: [' 甲 ', '乙'] });
  await notes.create({ id: 42, title: 'B', content: emptyDoc, tags: ['甲'] });
  assert.deepEqual(
    (await notes.listByTag('甲')).map((note) => note.id),
    [42, 41],
  );
  assert.equal(await notes.renameTag('乙', ''), 1);
  assert.deepEqual((await notes.get(41)).tags, ['甲']);
  assert.deepEqual(await notes.tagCounts(), [{ tag: '甲', count: 2 }]);
});

test('saving the same content leaves the update time', async () => {
  const notes = new MemoryNoteRepository();
  const service = new NoteService(notes);
  const created = await service.create({ id: 7, kind: 'note', title: '原来', content: emptyDoc });
  const again = await service.saveContent(7, emptyDoc, '原来');
  assert.equal(again.updatedAt, created.updatedAt);
  assert.equal(again.version, created.version);
  const changed = await service.saveContent(7, emptyDoc, '改过');
  assert.equal(changed.title, '改过');
  assert.equal(changed.version, created.version + 1);
});
