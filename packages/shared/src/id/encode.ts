import {
  ID_DEVICE_SEQ_SPACE,
  ID_MAX_DEVICE,
  ID_MAX_SEQ,
  ID_MAX_TIMESTAMP,
  ID_SEQ_SPACE,
  SECONDS_YEAR0_TO_UNIX,
} from './constants.js';

export function isDeviceId(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= ID_MAX_DEVICE;
}

export function isNoteId(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
}

export function timestampFromYear0(nowMs = Date.now()): number {
  return Math.floor(nowMs / 1000 + SECONDS_YEAR0_TO_UNIX);
}

export function encodeId(timestamp: number, deviceId: number, seq: number): number {
  if (!Number.isInteger(timestamp) || timestamp < 0 || timestamp > ID_MAX_TIMESTAMP) {
    throw new Error('invalid id timestamp');
  }
  if (!isDeviceId(deviceId)) {
    throw new Error('invalid device id');
  }
  if (!Number.isInteger(seq) || seq < 0 || seq > ID_MAX_SEQ) {
    throw new Error('invalid id sequence');
  }
  return timestamp * ID_DEVICE_SEQ_SPACE + deviceId * ID_SEQ_SPACE + seq;
}

export function decodeId(id: number): { timestamp: number; deviceId: number; seq: number } {
  if (!isNoteId(id)) {
    throw new Error('invalid note id');
  }
  const seq = id % ID_SEQ_SPACE;
  const deviceId = Math.floor(id / ID_SEQ_SPACE) % (ID_MAX_DEVICE + 1);
  const timestamp = Math.floor(id / ID_DEVICE_SEQ_SPACE);
  return { timestamp, deviceId, seq };
}

export function randomDeviceId(): number {
  const cryptoObj = (globalThis as typeof globalThis & {
    crypto?: { getRandomValues?: (array: Uint8Array) => Uint8Array };
  }).crypto;
  if (typeof cryptoObj?.getRandomValues === 'function') {
    const bytes = new Uint8Array(1);
    cryptoObj.getRandomValues(bytes);
    return bytes[0]!;
  }
  return Math.floor(Math.random() * (ID_MAX_DEVICE + 1));
}
