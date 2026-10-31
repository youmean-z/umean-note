/** 38-bit seconds from year 0 | 8-bit device | 7-bit sequence. Fits in JS safe integer. */
export const ID_TIME_BITS = 38;
export const ID_DEVICE_BITS = 8;
export const ID_SEQ_BITS = 7;

export const ID_MAX_DEVICE = (1 << ID_DEVICE_BITS) - 1; // 255
export const ID_MAX_SEQ = (1 << ID_SEQ_BITS) - 1; // 127
export const ID_MAX_TIMESTAMP = 2 ** ID_TIME_BITS - 1;

export const ID_SEQ_SPACE = 1 << ID_SEQ_BITS; // 128
export const ID_DEVICE_SEQ_SPACE = 1 << (ID_DEVICE_BITS + ID_SEQ_BITS); // 32768

/**
 * Mean Gregorian year length. JS Date.UTC(0, …) maps 0–99 to 1900–1999,
 * so year-0 epoch must be a numeric offset from Unix time.
 */
export const SECONDS_YEAR0_TO_UNIX = 1970 * 365.2425 * 86400; // 62_167_195_440

/** Small rollback uses logical clock; larger rollback rotates device id from the pool. */
export const ID_SMALL_ROLLBACK_SECONDS = 5;

/** How many device ids to keep locally (active + reserve). */
export const ID_POOL_TARGET_SIZE = 3;

/** Refill when reserve falls to this many. */
export const ID_POOL_REFILL_AT = 1;
