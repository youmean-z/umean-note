import { DatabaseSync } from 'node:sqlite';
import type { SqlDriver, SqlValue } from '@umean-note/shared';

export function createNodeSqliteDriver(db: DatabaseSync): SqlDriver {
  return {
    async exec(sql: string): Promise<void> {
      db.exec(sql);
    },
    async get<T extends Record<string, unknown>>(
      sql: string,
      params: SqlValue[] = [],
    ): Promise<T | undefined> {
      const row = db.prepare(sql).get(...params);
      return row as T | undefined;
    },
    async all<T extends Record<string, unknown>>(
      sql: string,
      params: SqlValue[] = [],
    ): Promise<T[]> {
      return db.prepare(sql).all(...params) as T[];
    },
    async run(sql: string, params: SqlValue[] = []): Promise<{ changes: number }> {
      const result = db.prepare(sql).run(...params);
      return { changes: Number(result.changes ?? 0) };
    },
  };
}
