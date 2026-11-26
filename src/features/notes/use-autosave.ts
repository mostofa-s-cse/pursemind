"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Debounced autosave. `schedule()` marks the note dirty and saves after `delayMs` of quiet; `flush()` saves now (blur,
 * leaving the note). Saves never overlap: edits made while one is in flight are saved right after it. A failed save
 * keeps the note dirty and is retried; `stop()` ends all saving (used after a version conflict, so a stale tab cannot
 * overwrite the newer note).
 */
export function useAutosave({ delayMs, save }: { delayMs: number; save: () => Promise<{ ok: boolean; stop?: boolean }> }) {
  const [state, setState] = useState<SaveState>("idle");
  const saveRef = useRef(save);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const running = useRef<Promise<void> | null>(null);
  const stopped = useRef(false);
  const retry = useRef<() => void>(() => {});

  useEffect(() => {
    saveRef.current = save;
  });

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const run = useCallback((): Promise<void> => {
    if (running.current) return running.current;
    const loop = async () => {
      while (dirty.current && !stopped.current) {
        dirty.current = false;
        setState("saving");
        const res = await saveRef.current();
        if (res.stop) {
          stopped.current = true;
          setState("error");
          return;
        }
        if (!res.ok) {
          dirty.current = true;
          setState("error");
          timer.current = setTimeout(() => retry.current(), 5000);
          return;
        }
        setState(dirty.current ? "saving" : "saved");
      }
    };
    running.current = loop().finally(() => {
      running.current = null;
    });
    return running.current;
  }, []);

  useEffect(() => {
    retry.current = () => void run();
  }, [run]);

  const schedule = useCallback(() => {
    if (stopped.current) return;
    dirty.current = true;
    clear();
    timer.current = setTimeout(() => void run(), delayMs);
  }, [delayMs, run]);

  const flush = useCallback(async () => {
    clear();
    if (dirty.current) await run();
  }, [run]);

  const stop = useCallback(() => {
    stopped.current = true;
    clear();
  }, []);

  // Leaving the note (or the page) saves what is pending, and the browser warns while something is unsaved.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current && !stopped.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      clear();
      if (dirty.current && !stopped.current) void run();
    };
  }, [run]);

  return { state, schedule, flush, stop };
}
