"use client";

import { useEffect } from "react";

const SEEN_KEY = "pm-unread-seen";
const MUTE_KEY = "pm-sound";

const read = (k: string) => {
  try { return localStorage.getItem(k); } catch { return null; }
};
const write = (k: string, v: string) => {
  try { localStorage.setItem(k, v); } catch { /* private mode: no sound memory, fine */ }
};

/** A short two-note chime made with the Web Audio API (no audio file to ship). */
function chime(ctx: AudioContext) {
  const t0 = ctx.currentTime;
  for (const [i, freq] of [880, 1318.5].entries()) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = t0 + i * 0.14;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.6);
  }
}

let lastSeen: number | null | undefined; // undefined: not read from storage yet; null: first visit in this browser
let waiting = false;

/** Plays the chime now, or at the first tap or key press if the browser still blocks sound. */
function playWhenAllowed() {
  const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx || waiting) return;
  const ctx = new AudioCtx();
  let done = false;
  const attempt = () => {
    if (done) return;
    // A blocked resume() stays pending and resolves at the first tap, so `done` keeps it and the listener from chiming twice.
    void ctx.resume().then(() => {
      if (done || ctx.state !== "running") return;
      done = true;
      waiting = false;
      chime(ctx);
      setTimeout(() => void ctx.close().catch(() => undefined), 1500);
    }).catch(() => undefined);
  };
  waiting = true;
  attempt();
  if (!done) {
    const onFirst = () => {
      window.removeEventListener("pointerdown", onFirst);
      window.removeEventListener("keydown", onFirst);
      attempt();
    };
    window.addEventListener("pointerdown", onFirst, { once: true });
    window.addEventListener("keydown", onFirst, { once: true });
  }
}

/**
 * Plays a chime when the unread count is higher than the last one this browser saw (new notifications arrive while the
 * page loads, so the count only changes between renders). Browsers block sound before the first tap or key press; if
 * that is the case the chime waits for it. Set `localStorage["pm-sound"] = "off"` to silence it. The state lives outside
 * the component so React's double effect run in development cannot cancel or repeat the chime.
 */
export function NotificationSound({ unread }: { unread: number }) {
  useEffect(() => {
    if (lastSeen === undefined) {
      const raw = read(SEEN_KEY);
      lastSeen = raw === null ? null : Number(raw);
    }
    const increased = lastSeen !== null && unread > lastSeen;
    lastSeen = unread;
    write(SEEN_KEY, String(unread));
    if (increased && read(MUTE_KEY) !== "off") playWhenAllowed();
  }, [unread]);
  return null;
}
