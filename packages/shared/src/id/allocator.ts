import { ID_MAX_DEVICE } from './constants.js';
import { isDeviceId, randomDeviceId } from './encode.js';

/** Server (or local stub) that leases and retires worker ids. */
export type DeviceIdAllocator = {
  /** Claim unused device ids. May return fewer than requested if the pool is exhausted. */
  claim(count: number, exclude?: Iterable<number>): Promise<number[]>;
  /** Mark ids as permanently occupied / retired. */
  retire(ids: number[]): Promise<void>;
};

/**
 * Offline / pre-server stub: picks random free ids from 0–255.
 * Replace with an HTTP allocator once the backend exists.
 */
export class LocalRandomAllocator implements DeviceIdAllocator {
  private readonly occupied = new Set<number>();

  constructor(seedOccupied: Iterable<number> = []) {
    for (const id of seedOccupied) {
      if (isDeviceId(id)) {
        this.occupied.add(id);
      }
    }
  }

  async claim(count: number, exclude: Iterable<number> = []): Promise<number[]> {
    const blocked = new Set(this.occupied);
    for (const id of exclude) {
      if (isDeviceId(id)) {
        blocked.add(id);
      }
    }

    const claimed: number[] = [];
    const free: number[] = [];
    for (let id = 0; id <= ID_MAX_DEVICE; id += 1) {
      if (!blocked.has(id)) {
        free.push(id);
      }
    }

    while (claimed.length < count && free.length > 0) {
      const index = Math.floor(Math.random() * free.length);
      const [id] = free.splice(index, 1);
      if (id == null) {
        break;
      }
      this.occupied.add(id);
      claimed.push(id);
    }

    // Extremely unlikely: all 256 taken. Prefer any unused-in-this-batch id
    // so local-only usage never hard-fails before a real server exists.
    let guard = 0;
    while (claimed.length < count && guard < ID_MAX_DEVICE + 1) {
      guard += 1;
      const id = randomDeviceId();
      if (claimed.includes(id)) {
        continue;
      }
      this.occupied.add(id);
      claimed.push(id);
    }

    return claimed;
  }

  async retire(ids: number[]): Promise<void> {
    for (const id of ids) {
      if (isDeviceId(id)) {
        this.occupied.add(id);
      }
    }
  }
}
