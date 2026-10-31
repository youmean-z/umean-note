import {
  emptyIdState,
  normalizeIdState,
  type IdGeneratorState,
  type IdStateStore,
} from '../id/store.js';
import { KV_ID_STATE } from './schema.js';
import type { SqlDriver } from './sql.js';

/**
 * SQLite-backed id pool state with an in-memory cache.
 * Call `hydrate()` once at boot before configuring SnowflakeIdGenerator.
 */
export class SqliteIdStateStore implements IdStateStore {
  private cache: IdGeneratorState = emptyIdState();
  private writeChain: Promise<void> = Promise.resolve();

  constructor(
    private readonly db: SqlDriver,
    private readonly key = KV_ID_STATE,
  ) {}

  async hydrate(): Promise<IdGeneratorState> {
    const row = await this.db.get<{ value: string }>(`SELECT value FROM kv WHERE key = ?`, [
      this.key,
    ]);
    if (!row) {
      this.cache = emptyIdState();
      return this.cache;
    }
    try {
      this.cache = normalizeIdState(JSON.parse(row.value) as unknown);
    } catch {
      this.cache = emptyIdState();
    }
    return this.getState();
  }

  read(): IdGeneratorState {
    return this.getState();
  }

  write(state: IdGeneratorState): void {
    this.cache = normalizeIdState(state);
    const snapshot = this.getState();
    this.writeChain = this.writeChain
      .then(() =>
        this.db.run(
          `INSERT INTO kv (key, value) VALUES (?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          [this.key, JSON.stringify(snapshot)],
        ),
      )
      .then(() => undefined)
      .catch(() => undefined);
  }

  /** Flush pending KV writes (call before app quit if needed). */
  flush(): Promise<void> {
    return this.writeChain;
  }

  private getState(): IdGeneratorState {
    return {
      active: this.cache.active,
      reserve: [...this.cache.reserve],
      lastTimestamp: this.cache.lastTimestamp,
      lastSequence: this.cache.lastSequence,
      pendingRetire: [...this.cache.pendingRetire],
    };
  }
}
