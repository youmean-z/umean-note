export type SqlValue = string | number | null | Uint8Array | bigint;

/** Minimal async SQL surface so desktop and mobile can share repository code. */
export interface SqlDriver {
  exec(sql: string): Promise<void>;
  get<T extends Record<string, unknown>>(
    sql: string,
    params?: SqlValue[],
  ): Promise<T | undefined>;
  all<T extends Record<string, unknown>>(sql: string, params?: SqlValue[]): Promise<T[]>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
}
