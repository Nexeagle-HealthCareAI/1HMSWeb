import { useMemo, useSyncExternalStore } from 'react';
import { format } from 'date-fns';
import { USE_DOCBOARD_MOCK } from '../../config/docboardMock';

// Browser-only memory for the Today queue. Nothing here is sent to the server.
//  - paused: D25 "Pause and start". The visit stays In consult with a Paused tag. The api-map says a
//    browser-only mark is enough, so it works with the mock on or off.
//  - startedAt: only with the mock on. The server does not move a visit to Under Consult when the
//    doctor presses Start (D12, backend-needs.md section 2), so the browser remembers it.
//  - open: the visit whose pad the doctor has open. When the board is shown again that visit is
//    paused automatically (D25: "Back to queue pauses the open visit").
// Kept in sessionStorage and cleared on a new day. Writes are synchronous because the board is left
// (navigation to the pad) right after Start, before React would run an effect.

const KEY = 'docboard.todayQueue.v1';

interface Stored {
  day: string;
  startedAt: Record<string, number>;
  paused: string[];
  open: string | null;
}

const today = () => format(new Date(), 'yyyy-MM-dd');
const empty = (): Stored => ({ day: today(), startedAt: {}, paused: [], open: null });

function load(): Stored {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Stored;
    return parsed.day === today() ? { ...empty(), ...parsed } : empty();
  } catch {
    return empty();
  }
}

let current: Stored = load();
const listeners = new Set<() => void>();

function update(fn: (s: Stored) => Stored) {
  const next = fn(current);
  if (next === current) return;
  current = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage blocked: the queue still works for this page view */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getSnapshot = () => current;

export const queueActions = {
  /** Mock only: remember that the doctor pressed Start on this visit. */
  markStarted(id: string) {
    if (!USE_DOCBOARD_MOCK) return;
    update((s) => (s.startedAt[id] ? s : { ...s, startedAt: { ...s.startedAt, [id]: Date.now() } }));
  },
  pause(id: string) {
    update((s) => (s.paused.includes(id) ? s : { ...s, paused: [...s.paused, id] }));
  },
  unpause(id: string) {
    update((s) => (s.paused.includes(id) ? { ...s, paused: s.paused.filter((p) => p !== id) } : s));
  },
  setOpen(id: string | null) {
    update((s) => (s.open === id ? s : { ...s, open: id }));
  },
};

/** The value of `open` right now, read without subscribing (used once, when the board appears). */
export const readOpenVisit = () => current.open;

export function useQueueState() {
  const state = useSyncExternalStore(subscribe, getSnapshot);
  const started = useMemo(() => new Set(Object.keys(state.startedAt)), [state.startedAt]);
  const paused = useMemo(() => new Set(state.paused), [state.paused]);
  return { startedAt: state.startedAt, started, paused };
}
