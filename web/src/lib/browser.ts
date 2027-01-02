import { useSyncExternalStore } from 'react';
import type { LocalPiece, Note } from './types';

/** What this browser keeps to itself. The key and names go back to before there was a database, so nobody's scores are lost. */
export interface BrowserState {
  /** Pieces added or changed here, by id. */
  pieces: Record<string, LocalPiece>;
  notes: Note[];
  /** When a piece was deleted here, by id. Deleted notes are under "n" and their time. */
  gone: Record<string, number>;
  log: { at: number; id: string; mode: string; ok: boolean }[];
  /** Pieces whose name has been shown. */
  heard: Record<string, 1>;
  /** Lists switched off for the games. */
  off: Record<string, 1>;
  /** Players' names, from the last game. */
  names: string[];
  /** The bingo card: what each square asks for, and which are marked. */
  card: { c: number[]; on: number[]; level?: number } | null;
  /** The shared lists the last piece was added to. */
  addTo?: string[];
  /** Videos that wouldn't play here, by piece. A new link for the piece clears it. */
  broken?: Record<string, string>;
  /** How long each video is, in seconds, once it's been played. */
  lengths?: Record<string, number>;
  /** Today's Piece of the day: each try is a piece's id, or '' for a skip. */
  daily?: { day: string; instead: string[]; tries: string[] };
  /** What was last chosen before each game. */
  picks?: Record<string, number>;
  /** Weeks and lists opened or closed in Pieces, by name. */
  open?: Record<string, boolean>;
}

const KEY = 'second-hearing';
const EMPTY: BrowserState = { pieces: {}, notes: [], gone: {}, log: [], heard: {}, off: {}, names: [], card: null };

function load(): BrowserState {
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<BrowserState>) };
  } catch {
    return EMPTY;
  }
}

let state = load();
let failed = false;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const browserState = (): BrowserState => state;

export function update(change: (s: BrowserState) => Partial<BrowserState>): void {
  state = { ...state, ...change(state) };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    failed = false;
  } catch {
    failed = true;
  }
  listeners.forEach((fn) => fn());
}

export const useBrowserState = (): BrowserState => useSyncExternalStore(subscribe, browserState);
/** True when this browser is refusing to save, as some do in private windows. */
export const useSaveFailed = (): boolean => useSyncExternalStore(subscribe, () => failed);

export const without = <T,>(record: Record<string, T>, ...ids: string[]): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([id]) => !ids.includes(id)));

export const markHeard = (id: string) => {
  if (!state.heard[id]) update((s) => ({ heard: { ...s.heard, [id]: 1 } }));
};
export const markBroken = (id: string, yt: string) => {
  if (state.broken?.[id] !== yt) update((s) => ({ broken: { ...s.broken, [id]: yt } }));
};
export const markPlays = (id: string) => {
  if (state.broken?.[id]) update((s) => ({ broken: without(s.broken ?? {}, id) }));
};
export const keepLength = (yt: string, seconds: number) => {
  if (state.lengths?.[yt] !== seconds) update((s) => ({ lengths: { ...s.lengths, [yt]: seconds } }));
};
export const keepPiece = (id: string, piece: LocalPiece) =>
  update((s) => ({ pieces: { ...s.pieces, [id]: { ...piece, at: Date.now() } } }));
/** Lets go of this browser's own version, once the shared one has it. */
export const dropOwn = (...ids: string[]) =>
  update((s) => ({ pieces: without(s.pieces, ...ids), gone: without(s.gone, ...ids) }));
