import type { NoteId } from '../types/note.js';
import { normalizeSyncOrigin, runSync, type RunSyncOptions, type SyncFetch, type SyncSettings } from './engine.js';

export type BlogCategory = {
  id: number;
  name: string;
  sortOrder: number;
};

export type BookPostStatus = {
  noteId: number;
  updatedAt: string;
};

export class PublishRequestError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.name = 'PublishRequestError';
    this.code = code;
  }
}

type FetchJSON = {
  status: number;
  body: unknown;
};

function defaultFetch(): SyncFetch {
  const fetchFn = (globalThis as { fetch?: SyncFetch }).fetch;
  if (!fetchFn) {
    throw new PublishRequestError('sync_failed');
  }
  return fetchFn;
}

async function send(
  fetchImpl: SyncFetch,
  origin: string,
  apiKey: string,
  path: string,
  method: 'GET' | 'POST',
  body?: unknown,
): Promise<FetchJSON> {
  const response = await fetchImpl(`${origin}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (response.status === 204) {
    return { status: 204, body: null };
  }
  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }
  return { status: response.status, body: parsed };
}

function errorCode(status: number, body: unknown): string {
  if (body && typeof body === 'object' && 'error' in body) {
    const code = (body as { error?: unknown }).error;
    if (typeof code === 'string' && code !== '') {
      return code;
    }
  }
  if (status === 401) {
    return 'unauthorized';
  }
  return 'sync_failed';
}

function requireOK(result: FetchJSON): unknown {
  if (result.status < 200 || result.status >= 300) {
    throw new PublishRequestError(errorCode(result.status, result.body));
  }
  return result.body;
}

async function credentials(getSettings: RunSyncOptions['getSettings']): Promise<{ origin: string; apiKey: string }> {
  const settings = await getSettings();
  const origin = normalizeSyncOrigin(settings.serverUrl);
  const apiKey = settings.apiKey.trim();
  if (!origin || !apiKey) {
    throw new PublishRequestError('unconfigured');
  }
  return { origin, apiKey };
}

export async function listCategories(
  origin: string,
  apiKey: string,
  fetchImpl?: SyncFetch,
): Promise<BlogCategory[]> {
  const result = await send(fetchImpl ?? defaultFetch(), origin, apiKey, '/api/sync/blog/categories', 'GET');
  const body = requireOK(result) as { categories?: BlogCategory[] };
  return body.categories ?? [];
}

export async function listBookPosts(
  origin: string,
  apiKey: string,
  bookId: NoteId,
  fetchImpl?: SyncFetch,
): Promise<BookPostStatus[]> {
  const result = await send(
    fetchImpl ?? defaultFetch(),
    origin,
    apiKey,
    `/api/sync/posts?bookId=${bookId}`,
    'GET',
  );
  const body = requireOK(result) as { posts?: BookPostStatus[] };
  return body.posts ?? [];
}

export function noteEditedSincePublish(noteUpdatedAt: string, snapshotUpdatedAt: string): boolean {
  const local = Date.parse(noteUpdatedAt);
  const remote = Date.parse(snapshotUpdatedAt);
  if (Number.isNaN(local) || Number.isNaN(remote)) {
    return false;
  }
  return local > remote;
}

export type PublishNoteOptions = RunSyncOptions & {
  noteId: NoteId;
  categoryId?: number;
  chooseCategory?: (categories: BlogCategory[]) => Promise<number | null>;
};

export async function publishNote(options: PublishNoteOptions): Promise<{ noteId: NoteId; bookId: NoteId } | null> {
  const { origin, apiKey } = await credentials(options.getSettings);
  const fetchImpl = options.fetchImpl ?? defaultFetch();
  await options.persistCurrent?.();
  const synced = await runSync(options);
  if (!synced.ok || synced.skipped) {
    throw new PublishRequestError('sync_failed');
  }
  const noteId = options.noteId;
  if (synced.retargets.some((item) => item.from === noteId)) {
    throw new PublishRequestError('conflict');
  }
  const note = await options.store.getNote(noteId);
  if (!note || note.deletedAt || note.kind !== 'note' || note.parentId == null) {
    throw new PublishRequestError('bad request');
  }
  const bookId = note.parentId;
  const published = await listBookPosts(origin, apiKey, bookId, fetchImpl);
  let categoryId = published.length > 0 ? undefined : options.categoryId;
  if (published.length === 0 && categoryId == null) {
    const picked = await pickCategory(origin, apiKey, fetchImpl, options.chooseCategory);
    if (picked == null) {
      return null;
    }
    categoryId = picked;
  }
  try {
    const posted = await postPublish(fetchImpl, origin, apiKey, noteId, bookId, categoryId, options.chooseCategory);
    return { noteId: posted.noteId, bookId: posted.bookId };
  } catch (error) {
    if (error instanceof PublishRequestError && error.code === 'cancelled') {
      return null;
    }
    throw error;
  }
}

async function pickCategory(
  origin: string,
  apiKey: string,
  fetchImpl: SyncFetch,
  chooseCategory: PublishNoteOptions['chooseCategory'],
): Promise<number | null> {
  const categories = await listCategories(origin, apiKey, fetchImpl);
  if (categories.length === 0) {
    throw new PublishRequestError('no_categories');
  }
  if (!chooseCategory) {
    throw new PublishRequestError('category_required');
  }
  return chooseCategory(categories);
}

async function postPublish(
  fetchImpl: SyncFetch,
  origin: string,
  apiKey: string,
  noteId: NoteId,
  bookId: NoteId,
  categoryId: number | undefined,
  chooseCategory: PublishNoteOptions['chooseCategory'],
): Promise<{ noteId: NoteId; bookId: NoteId }> {
  const sendOnce = (id: number | undefined) =>
    send(fetchImpl, origin, apiKey, '/api/sync/posts/publish', 'POST', {
      noteId,
      bookId,
      ...(id == null ? {} : { categoryId: id }),
    });
  let result = await sendOnce(categoryId);
  if (result.status === 400 && errorCode(result.status, result.body) === 'category_required') {
    const picked = await pickCategory(origin, apiKey, fetchImpl, chooseCategory);
    if (picked == null) {
      throw new PublishRequestError('cancelled');
    }
    result = await sendOnce(picked);
  } else if (result.status === 409 && errorCode(result.status, result.body) === 'category_mismatch') {
    result = await sendOnce(undefined);
  }
  const body = requireOK(result) as { noteId?: number; bookId?: number };
  return {
    noteId: body.noteId ?? noteId,
    bookId: body.bookId ?? bookId,
  };
}

export async function unpublishNote(options: RunSyncOptions & { noteId: NoteId }): Promise<void> {
  const { origin, apiKey } = await credentials(options.getSettings);
  const fetchImpl = options.fetchImpl ?? defaultFetch();
  const result = await send(
    fetchImpl,
    origin,
    apiKey,
    `/api/sync/posts/${options.noteId}/unpublish`,
    'POST',
    {},
  );
  if (result.status === 404) {
    return;
  }
  requireOK(result);
}

/** Unpublish first. `removeLocal` runs only after the server accepts the withdrawal. */
export async function removeAfterUnpublish(
  options: RunSyncOptions & { noteId: NoteId; removeLocal: () => Promise<void> },
): Promise<void> {
  await unpublishNote(options);
  await options.removeLocal();
}

export function publishErrorMessage(code: string): string {
  switch (code) {
    case 'conflict':
      return '这篇文章冲突了，没有发布';
    case 'unconfigured':
      return '先在同步设置里填写服务器和 API Key';
    case 'sync_failed':
      return '同步失败，没有发布';
    case 'no_categories':
      return '还没有分类，先在管理页新建';
    case 'asset_missing':
      return '图片还没同步上去';
    case 'bad request':
      return '这篇不能发布';
    case 'unauthorized':
      return 'API Key 无效';
    case 'cancelled':
      return '没有选择分类';
    default:
      return '发布没有完成';
  }
}

export type { SyncSettings };
