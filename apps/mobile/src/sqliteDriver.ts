import type { SQLiteDatabase } from 'expo-sqlite';
import type { SqlDriver, SqlValue } from '@umean-note/shared';

export function createExpoSqliteDriver(db: SQLiteDatabase): SqlDriver {
  return {
    async exec(sql: string): Promise<void> {
      await db.execAsync(sql);
    },
    async get<T extends Record<string, unknown>>(
      sql: string,
      params: SqlValue[] = [],
    ): Promise<T | undefined> {
      const row = await db.getFirstAsync<T>(sql, params as (string | number | null)[]);
      return row ?? undefined;
    },
    async all<T extends Record<string, unknown>>(
      sql: string,
      params: SqlValue[] = [],
    ): Promise<T[]> {
      return db.getAllAsync<T>(sql, params as (string | number | null)[]);
    },
    async run(sql: string, params: SqlValue[] = []): Promise<{ changes: number }> {
      const result = await db.runAsync(sql, params as (string | number | null)[]);
      return { changes: result.changes };
    },
  };
}
