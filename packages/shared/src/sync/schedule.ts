import { runSync, type RunSyncOptions, type SyncRunResult } from './engine.js';

const timers = globalThis as unknown as {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
};

const SUCCESS_MS = 20_000;
const FAIL_MIN_MS = 15_000;
const FAIL_MAX_MS = 120_000;
const KICK_MS = 4_000;

export type SilentSyncOptions = RunSyncOptions & {
  onRetarget?: (from: number, to: number) => void;
  onChanged?: () => void;
  onCatchUpFailed?: () => void;
};

/** Background sync. Failures stay inside the loop; nothing is shown to the user. */
export function startSilentSync(options: SilentSyncOptions): {
  stop: () => void;
  kick: () => void;
} {
  let timer: unknown = null;
  let running = false;
  let stopped = false;
  let delay = SUCCESS_MS;

  const schedule = (wait: number) => {
    if (stopped) {
      return;
    }
    if (timer != null) {
      timers.clearTimeout(timer);
    }
    timer = timers.setTimeout(() => {
      void tick();
    }, wait);
  };

  const tick = async () => {
    if (stopped || running) {
      if (!stopped && !running) {
        schedule(delay);
      }
      return;
    }
    running = true;
    let outcome: SyncRunResult = { ok: false, skipped: false, changed: false, catchUp: false, retargets: [] };
    try {
      await options.persistCurrent?.();
      outcome = await runSync(options);
    } catch {
      outcome = { ok: false, skipped: false, changed: false, catchUp: false, retargets: [] };
      options.onCatchUp?.(false);
    } finally {
      running = false;
    }
    if (outcome.ok) {
      delay = SUCCESS_MS;
      for (const retarget of outcome.retargets) {
        options.onRetarget?.(retarget.from, retarget.to);
      }
      if (outcome.changed) {
        options.onChanged?.();
      }
    } else {
      delay = Math.min(FAIL_MAX_MS, Math.max(FAIL_MIN_MS, delay * 2));
      if (outcome.catchUp) {
        options.onCatchUpFailed?.();
      }
    }
    schedule(delay);
  };

  void tick();

  return {
    stop: () => {
      stopped = true;
      if (timer != null) {
        timers.clearTimeout(timer);
        timer = null;
      }
    },
    kick: () => {
      if (stopped) {
        return;
      }
      schedule(KICK_MS);
    },
  };
}
