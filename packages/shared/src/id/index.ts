import {
  ID_MAX_SEQ,
  ID_MAX_TIMESTAMP,
  ID_POOL_REFILL_AT,
  ID_POOL_TARGET_SIZE,
  ID_SMALL_ROLLBACK_SECONDS,
} from './constants.js';
import type { DeviceIdAllocator } from './allocator.js';
import { LocalRandomAllocator } from './allocator.js';
import { encodeId, isDeviceId, timestampFromYear0 } from './encode.js';
import {
  createDefaultIdStateStore,
  emptyIdState,
  normalizeIdState,
  type IdGeneratorState,
  type IdStateStore,
} from './store.js';

export type SnowflakeIdGeneratorOptions = {
  store?: IdStateStore;
  allocator?: DeviceIdAllocator;
  poolTargetSize?: number;
  refillAt?: number;
  smallRollbackSeconds?: number;
  /**
   * When false, sync() does not retire or refill.
   * Set after a server bind so pendingRetire stays until the server acks.
   */
  localPoolSync?: boolean;
};

/**
 * 53-bit snowflake id generator with a local device-id pool.
 *
 * - Small clock rollback: keep issuing on logical time (no device switch).
 * - Large clock rollback: rotate to a reserved device id; old id → pendingRetire.
 * - sync(): retire pending ids via allocator and refill the pool (stubbed locally until server exists).
 */
export class SnowflakeIdGenerator {
  private readonly store: IdStateStore;
  private readonly allocator: DeviceIdAllocator;
  private readonly poolTargetSize: number;
  private readonly refillAt: number;
  private readonly smallRollbackSeconds: number;
  private readonly localPoolSync: boolean;
  private state: IdGeneratorState;
  private syncTask: Promise<void> | null = null;

  constructor(options: SnowflakeIdGeneratorOptions = {}) {
    this.store = options.store ?? createDefaultIdStateStore();
    this.allocator = options.allocator ?? new LocalRandomAllocator();
    this.poolTargetSize = options.poolTargetSize ?? ID_POOL_TARGET_SIZE;
    this.refillAt = options.refillAt ?? ID_POOL_REFILL_AT;
    this.smallRollbackSeconds = options.smallRollbackSeconds ?? ID_SMALL_ROLLBACK_SECONDS;
    this.localPoolSync = options.localPoolSync !== false;
    this.state = normalizeIdState(this.store.read() ?? emptyIdState());
  }

  getState(): IdGeneratorState {
    return {
      active: this.state.active,
      reserve: [...this.state.reserve],
      lastTimestamp: this.state.lastTimestamp,
      lastSequence: this.state.lastSequence,
      pendingRetire: [...this.state.pendingRetire],
    };
  }

  getActiveDeviceId(): number | null {
    return this.state.active;
  }

  /** Ensure there is at least one active device id (offline-safe via local allocator). */
  async ensureReady(): Promise<void> {
    if (!this.localPoolSync) {
      return;
    }
    if (this.state.active != null) {
      await this.sync();
      return;
    }
    await this.refillPool(true);
  }

  /**
   * Report retired ids and top up the reserve pool.
   * After a server bind this is a no-op; the sync engine retires and refills.
   */
  sync(): Promise<void> {
    if (!this.localPoolSync) {
      return Promise.resolve();
    }
    if (!this.syncTask) {
      this.syncTask = this.runSync().finally(() => {
        this.syncTask = null;
      });
    }
    return this.syncTask;
  }

  nextId(nowMs = Date.now()): number {
    this.ensureActiveSync();

    let timestamp = timestampFromYear0(nowMs);
    const last = this.state.lastTimestamp;

    if (last >= 0 && timestamp < last) {
      const rollback = last - timestamp;
      if (rollback <= this.smallRollbackSeconds) {
        timestamp = last;
      } else if (this.rotateDeviceForRollback()) {
        // New device id starts a fresh sequence timeline at wall-clock time.
        timestamp = timestampFromYear0(nowMs);
        this.state.lastTimestamp = -1;
        this.state.lastSequence = 0;
      } else {
        // Pool empty: stay on logical clock so note creation never hard-fails offline.
        timestamp = last;
      }
    }

    if (timestamp > ID_MAX_TIMESTAMP) {
      throw new Error('id timestamp overflow');
    }

    let sequence = 0;
    if (timestamp === this.state.lastTimestamp) {
      sequence = this.state.lastSequence + 1;
      if (sequence > ID_MAX_SEQ) {
        timestamp += 1;
        sequence = 0;
        if (timestamp > ID_MAX_TIMESTAMP) {
          throw new Error('id timestamp overflow');
        }
      }
    }

    const deviceId = this.state.active!;
    const id = encodeId(timestamp, deviceId, sequence);
    this.state.lastTimestamp = timestamp;
    this.state.lastSequence = sequence;
    this.persist();
    return id;
  }

  /** First bind: point the pool at server-issued ids and drop pre-bind retirements. */
  applyDeviceMapping(mapping: Readonly<Record<number, number>>): void {
    const mapId = (id: number | null): number | null => {
      if (id == null) {
        return null;
      }
      return mapping[id] ?? id;
    };
    this.state.active = mapId(this.state.active);
    this.state.reserve = this.state.reserve.map((id) => mapping[id] ?? id);
    this.state.pendingRetire = [];
    this.persist();
  }

  /** Drop ids the server has retired. */
  acknowledgeRetired(ids: readonly number[]): void {
    const drop = new Set(ids);
    this.state.pendingRetire = this.state.pendingRetire.filter((id) => !drop.has(id));
    this.persist();
  }

  /** Append server-issued spare ids. Does not rewrite existing notes. */
  addReserve(ids: readonly number[]): void {
    const held = this.heldIds();
    for (const id of ids) {
      if (!isDeviceId(id) || held.has(id)) {
        continue;
      }
      this.state.reserve.push(id);
      held.add(id);
    }
    this.persist();
  }

  private ensureActiveSync(): void {
    if (this.state.active != null) {
      return;
    }
    // Best-effort local claim without awaiting (create paths are sync today).
    // Prefer calling ensureReady()/sync() during app boot.
    const claimed = this.claimLocalFallback(1);
    if (claimed.length === 0) {
      throw new Error('no device id available');
    }
    this.state.active = claimed[0]!;
    this.persist();
  }

  private rotateDeviceForRollback(): boolean {
    const next = this.state.reserve.shift();
    if (next == null || !isDeviceId(next)) {
      return false;
    }
    const previous = this.state.active;
    if (previous != null && isDeviceId(previous) && !this.state.pendingRetire.includes(previous)) {
      this.state.pendingRetire.push(previous);
    }
    this.state.active = next;
    this.persist();
    return true;
  }

  private async runSync(): Promise<void> {
    const pending = [...this.state.pendingRetire];
    if (pending.length > 0) {
      await this.allocator.retire(pending);
      this.state.pendingRetire = this.state.pendingRetire.filter((id) => !pending.includes(id));
      this.persist();
    }
    await this.refillPool(false);
  }

  private async refillPool(forceActive: boolean): Promise<void> {
    const held = this.heldIds();
    const have = (this.state.active != null ? 1 : 0) + this.state.reserve.length;
    const need = Math.max(0, this.poolTargetSize - have);
    const shouldRefill =
      forceActive || this.state.active == null || this.state.reserve.length <= this.refillAt || need > 0;
    if (!shouldRefill) {
      return;
    }

    const request = Math.max(need, this.state.active == null ? 1 : 0);
    if (request <= 0) {
      return;
    }

    const claimed = await this.allocator.claim(request, held);
    if (claimed.length === 0) {
      return;
    }

    for (const id of claimed) {
      if (!isDeviceId(id) || held.has(id)) {
        continue;
      }
      if (this.state.active == null) {
        this.state.active = id;
      } else {
        this.state.reserve.push(id);
      }
      held.add(id);
    }
    this.persist();
  }

  private heldIds(): Set<number> {
    const held = new Set<number>();
    if (this.state.active != null) {
      held.add(this.state.active);
    }
    for (const id of this.state.reserve) {
      held.add(id);
    }
    for (const id of this.state.pendingRetire) {
      held.add(id);
    }
    return held;
  }

  private claimLocalFallback(count: number): number[] {
    // Synchronous fallback used only before ensureReady; mirrors LocalRandomAllocator.
    const blocked = this.heldIds();
    const free: number[] = [];
    for (let id = 0; id <= 255; id += 1) {
      if (!blocked.has(id)) {
        free.push(id);
      }
    }
    const claimed: number[] = [];
    while (claimed.length < count && free.length > 0) {
      const index = Math.floor(Math.random() * free.length);
      const [id] = free.splice(index, 1);
      if (id == null) {
        break;
      }
      claimed.push(id);
    }
    return claimed;
  }

  private persist(): void {
    this.store.write(this.getState());
  }
}

let defaultGenerator: SnowflakeIdGenerator | null = null;

export function configureIdGenerator(generator: SnowflakeIdGenerator): void {
  defaultGenerator = generator;
}

export function getIdGenerator(): SnowflakeIdGenerator {
  if (!defaultGenerator) {
    defaultGenerator = new SnowflakeIdGenerator();
  }
  return defaultGenerator;
}

export function nextId(nowMs?: number): number {
  return getIdGenerator().nextId(nowMs);
}

export async function syncIdGenerator(): Promise<void> {
  await getIdGenerator().ensureReady();
}
