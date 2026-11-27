"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createAutosaver, type SaveResult, type SaveState } from "./autosave-core";

export type { SaveState };

/** React wrapper around createAutosaver: one autosaver per mount, a last save when the note is left, a warning while unsaved. */
export function useAutosave({ delayMs, save, onAbandoned }: { delayMs: number; save: () => Promise<SaveResult>; onAbandoned?: () => void }) {
  const [state, setState] = useState<SaveState>("idle");
  const latest = useRef({ save, onAbandoned });
  const saver = useRef<ReturnType<typeof createAutosaver> | null>(null);

  useEffect(() => {
    latest.current = { save, onAbandoned };
  });

  // Created in the effect, not during render: React StrictMode mounts, unmounts and mounts again in development, and a
  // disposed autosaver must not be reused.
  useEffect(() => {
    const a = createAutosaver({ delayMs, save: () => latest.current.save(), onState: setState, onAbandoned: () => latest.current.onAbandoned?.() });
    saver.current = a;
    const warn = (e: BeforeUnloadEvent) => {
      if (a.isDirty()) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      saver.current = null;
      void a.dispose();
    };
  }, [delayMs]);

  const schedule = useCallback(() => saver.current?.schedule(), []);
  const flush = useCallback(async () => {
    await saver.current?.flush();
  }, []);
  const stop = useCallback(() => saver.current?.stop(), []);
  return { state, schedule, flush, stop };
}
