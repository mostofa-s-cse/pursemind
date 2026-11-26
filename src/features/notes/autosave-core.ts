export type SaveState = "idle" | "saving" | "saved" | "error";
export type SaveResult = { ok: boolean; stop?: boolean };

/**
 * Debounced autosave without React, so it can be tested. `schedule()` marks the note dirty and saves after `delayMs` of
 * quiet; `flush()` saves now. Saves never overlap: edits made during one are saved right after it. A failed save keeps
 * the note dirty and is retried after `retryMs`. `stop()` (or a save result with `stop`, used for a version conflict and
 * for a note that no longer exists) ends all saving. `dispose()` is for leaving the note: it makes one last save, and if
 * that fails it reports the lost edit through `onAbandoned` and never sets a retry timer.
 */
export function createAutosaver(opts: {
  delayMs: number;
  retryMs?: number;
  save: () => Promise<SaveResult>;
  onState: (state: SaveState) => void;
  onAbandoned?: () => void;
}) {
  const { delayMs, retryMs = 5000, save, onState, onAbandoned } = opts;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let dirty = false;
  let running: Promise<void> | null = null;
  let stopped = false;
  let disposed = false;

  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  const run = (): Promise<void> => {
    if (running) return running;
    const loop = async () => {
      while (dirty && !stopped) {
        dirty = false;
        onState("saving");
        let res: SaveResult;
        try {
          res = await save();
        } catch {
          res = { ok: false };
        }
        if (res.stop) {
          stopped = true;
          onState("error");
          return;
        }
        if (!res.ok) {
          dirty = true;
          onState("error");
          if (disposed) onAbandoned?.();
          else timer = setTimeout(() => void run(), retryMs);
          return;
        }
        onState(dirty ? "saving" : "saved");
      }
    };
    running = loop().finally(() => {
      running = null;
    });
    return running;
  };

  return {
    schedule() {
      if (stopped || disposed) return;
      dirty = true;
      clear();
      timer = setTimeout(() => void run(), delayMs);
    },
    async flush() {
      clear();
      if (dirty && !stopped) await run();
    },
    stop() {
      stopped = true;
      clear();
    },
    async dispose() {
      disposed = true;
      clear();
      if (dirty && !stopped) await run();
    },
    isDirty: () => dirty && !stopped,
  };
}
