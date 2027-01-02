import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { browserState, keepLength, markBroken, markPlays } from './browser';
import type { Piece } from './types';

/** '' is the split screen. Wide pages have no stage, and show is Timeline, where the stage is most of it. */
export type Layout = '' | 'hero' | 'wide' | 'show';
/** ajar when idle, shut while guessing, open for the answer, house for the orchestra. */
export type Curtain = 'ajar' | 'shut' | 'open' | 'house' | 'room';

interface PlayerState {
  layout: Layout;
  curtain: Curtain;
  now: Piece | null;
  playing: boolean;
  /** YouTube's player has loaded. */
  loaded: boolean;
  trouble: string;
  /** Only a few seconds at a time, so there are no controls. */
  clip: boolean;
  /** Offer to open the curtain, in case the video is waiting for a click. */
  canPeek: boolean;
  /** Plays something else in place of a piece that won't play. Only in games, while there's something else. */
  swap: (() => void) | null;
  /** The stage light, once the answer is out. */
  light: string | null;
  /** How far in it is, in seconds. */
  time: number;
}

/** The parts of YouTube's player that are used here. */
interface YtPlayer {
  loadVideoById(v: { videoId: string; startSeconds: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  mute(): void;
  unMute(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
}
declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
    YT?: {
      Player: new (
        id: string,
        options: {
          playerVars: Record<string, string | number>;
          events: { onReady: () => void; onStateChange: (e: { data: number }) => void; onError: (e: { data: number }) => void };
        },
      ) => YtPlayer;
    };
  }
}

let state: PlayerState = {
  layout: '',
  curtain: 'ajar',
  now: null,
  playing: false,
  loaded: false,
  trouble: '',
  clip: false,
  canPeek: false,
  swap: null,
  light: null,
  time: 0,
};
const listeners = new Set<() => void>();
function set(change: Partial<PlayerState>): void {
  state = { ...state, ...change };
  listeners.forEach((fn) => fn());
}

export function usePlayer<T>(select: (s: PlayerState) => T): T {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => select(state),
  );
}

/** How the page wants the stage. */
export function useStage(layout: Layout, curtain: Curtain): void {
  useLayoutEffect(() => set({ layout, curtain }), [layout, curtain]);
}

/** What to do if the piece won't play. Null when there's nothing to play instead. */
export function useSwap(swap: (() => void) | null): void {
  const latest = useRef(swap);
  latest.current = swap;
  const can = !!swap;
  useLayoutEffect(() => {
    set({ swap: can ? () => latest.current?.() : null });
    return () => set({ swap: null });
  }, [can]);
}

/** Lights the stage while the page that asked is showing. */
export function useLight(colour: string): void {
  useLayoutEffect(() => {
    set({ light: colour });
    return () => set({ light: null });
  }, [colour]);
}

const PLAYING = 1;
/** When the next piece starts loading, in milliseconds after this one's going, so it never holds this one up. */
const HEAD_START = 1500;
/** How near the end a random spot can be, in seconds. */
const TAIL = 40;

/**
 * One of two YouTube players. One is playing and the other is out of sight, where it loads what's likely to be next,
 * on mute, and waits at the right spot.
 */
interface Slot {
  id: string;
  yt: YtPlayer | null;
  made: Promise<void> | null;
  p: Piece | null;
  /** How far through to start, from 0 to 1, while the length isn't known yet. Muted until then. */
  through: number | null;
  /** Where it last started, for "Same part". */
  spot: number;
  /** On the one that's waiting: loaded, and paused at its spot. */
  waiting: boolean;
  /** On the one that's waiting: it won't play. */
  failed: boolean;
}
const slot = (id: string): Slot => ({ id, yt: null, made: null, p: null, through: null, spot: 0, waiting: false, failed: false });
let on = slot('yt0');
let off = slot('yt1');

let api: Promise<void> | null = null;
let stall: ReturnType<typeof setTimeout> | undefined;
/** How much of a clip is left, and when it last started sounding. */
let clip: { left: number; since: number; timer?: ReturnType<typeof setTimeout> } | null = null;
/** What's likely to be next. */
let ahead: { p: Piece; at?: 'random'; through: number } | null = null;
let aheadTimer: ReturnType<typeof setTimeout> | undefined;
let settling: ReturnType<typeof setInterval> | undefined;

const loadApi = () =>
  (api ??= new Promise<void>((done) => {
    window.onYouTubeIframeAPIReady = done;
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      api = null;
      on.made = off.made = null;
      if (state.now) set({ trouble: 'YouTube didn’t load.', canPeek: false });
    };
    document.head.append(script);
  }));

const ready = (s: Slot) =>
  (s.made ??= loadApi().then(
    () =>
      new Promise<void>((done) => {
        const player = new window.YT!.Player(s.id, {
          playerVars: { rel: 0, playsinline: 1, origin: location.origin },
          events: {
            onReady: () => {
              s.yt = player;
              if (s === on) set({ loaded: true });
              done();
            },
            onStateChange: (e) => onStateChange(s, e.data),
            onError: (e) => onError(s, e.data),
          },
        });
      }),
  ));

const same = (a: Piece | null, b: Piece | null) => !!a && !!b && a.id === b.id && a.yt === b.yt;

/** A spot that far through, or null if we haven't played it before and so don't know how long it is. */
function spotIn(p: Piece, through: number, length = browserState().lengths?.[p.yt]): number | null {
  const start = p.start ?? 0;
  const end = p.end || length;
  return end ? Math.floor(start + through * Math.max(0, end - start - TAIL)) : null;
}

/** Somewhere in the first minute and a half, for a piece whose length we don't know: quicker than loading it twice to find out. */
const early = (p: Piece): number => (p.start ?? 0) + 12 + Math.floor(Math.random() * 78);

/** Gives a player a piece. With the length known it goes straight to its spot, so YouTube only has to load it once. */
function give(s: Slot, p: Piece, spot: number | null, through: number | null, quiet: boolean): void {
  s.p = p;
  s.spot = spot ?? p.start ?? 0;
  s.through = spot === null ? through : null;
  s.waiting = s.failed = false;
  if (quiet || s.through !== null) s.yt!.mute();
  else s.yt!.unMute();
  s.yt!.loadVideoById({ videoId: p.yt, startSeconds: s.spot });
}

/** Starts a piece at its beginning, at a given second, or somewhere random. */
export async function play(p: Piece, at?: number | 'random'): Promise<void> {
  endClip();
  await start(p, at, null);
}

/** `through` is for a spot that has to be exact. Without one, anywhere will do. */
async function start(p: Piece, at: number | 'random' | undefined, through: number | null): Promise<void> {
  clearTimeout(stall);
  set({ now: p, trouble: '', canPeek: false });
  if (at === 'random' && same(off.p, p) && !off.failed && off.yt) return bringOn();
  await ready(on);
  if (state.now !== p || !on.yt) return;
  const spot = at === 'random' ? (spotIn(p, through ?? Math.random()) ?? (through === null ? early(p) : null)) : (at ?? p.start ?? 0);
  if (same(on.p, p) && on.through === null && spot !== null) {
    // The same video, so there's nothing to fetch but another part of it.
    on.spot = spot;
    on.yt.unMute();
    on.yt.seekTo(spot, true);
    on.yt.playVideo();
  } else give(on, p, spot, through, false);
  if (!state.playing) watchForStall();
  lookAhead();
}

function watchForStall(): void {
  clearTimeout(stall);
  stall = setTimeout(() => set({ trouble: 'Not playing?', canPeek: true }), 8000);
}

/** Swaps the two players over, when the one out of sight already has the piece. */
function bringOn(): void {
  clearInterval(settling);
  on.p = null;
  on.yt?.stopVideo();
  [on, off] = [off, on];
  ahead = null;
  for (const s of [on, off]) document.getElementById(s.id)?.parentElement?.classList.toggle('on', s === on);
  set({ playing: false });
  watchForStall();
  on.waiting = false;
  // Still finding out its length: it's heard once it gets to its spot, as usual.
  if (on.through !== null) return;
  on.yt!.unMute();
  on.yt!.seekTo(on.spot, true);
  on.yt!.playVideo();
  // Nothing tells us it's playing if it already was.
  if (on.yt!.getPlayerState() === PLAYING) onStateChange(on, PLAYING);
}

/** iPhones only let a player make sound once it's been tapped, so there a second one would stay silent. */
const oneOnly = (): boolean =>
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ||
  !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

/** Loads the next piece once this one's going, or straight away if nothing's been started. */
function lookAhead(): void {
  clearTimeout(aheadTimer);
  const next = ahead;
  if (!next || same(off.p, next.p) || same(on.p, next.p) || oneOnly()) return;
  aheadTimer = setTimeout(
    () => {
      if (state.now && !state.playing) return; // PLAYING calls this again
      void ready(off).then(() => {
        if (ahead !== next || same(off.p, next.p) || !off.yt) return;
        give(off, next.p, spotIn(next.p, next.through), next.through, true);
        settle(off);
      });
    },
    state.now ? HEAD_START : 300,
  );
}

/** Waits for it to reach its spot, and holds it there. */
function settle(s: Slot): void {
  clearInterval(settling);
  settling = setInterval(() => {
    if (s !== off || !s.p || s.failed) return clearInterval(settling);
    if (s.through !== null || s.yt?.getPlayerState() !== PLAYING || s.yt.getCurrentTime() < s.spot) return;
    s.yt.pauseVideo();
    s.waiting = true;
    clearInterval(settling);
  }, 120);
}

/** What's likely to be played next, somewhere random or this far through, so that it starts at once. */
export function usePreload(p: Piece | null | undefined, through?: number): void {
  useEffect(() => {
    ahead = p?.yt ? { p, through: through ?? Math.random() } : null;
    lookAhead();
  }, [p?.id, p?.yt, through]);
}

/** Plays this many seconds from a spot partway through, which stays the same each time. */
export async function playClip(p: Piece, through: number, seconds: number): Promise<void> {
  endClip();
  clip = { left: seconds * 1000, since: 0 };
  set({ clip: true });
  const settled = same(on.p, p) && on.yt && on.through === null && !state.trouble;
  if (state.now !== p || !settled) return start(p, 'random', through);
  const already = state.playing;
  on.yt!.seekTo(on.spot, true);
  on.yt!.playVideo();
  // Nothing tells us it's started if it never stopped.
  if (already) runClip();
}
function runClip(): void {
  if (!clip || clip.since) return;
  clip.since = performance.now();
  clip.timer = setTimeout(() => {
    clip = null;
    on.yt?.pauseVideo();
  }, clip.left);
}
/** Waiting for more of the video doesn't count towards the clip. */
function holdClip(): void {
  if (!clip?.since) return;
  clearTimeout(clip.timer);
  clip.left -= performance.now() - clip.since;
  clip.since = 0;
}
function endClip(): void {
  clearTimeout(clip?.timer);
  clip = null;
  if (state.clip) set({ clip: false });
}

/** Gets YouTube's player ready before there's anything to play. */
export const warmUp = () => void ready(on);

export function stop(): void {
  endClip();
  clearTimeout(stall);
  clearTimeout(aheadTimer);
  clearInterval(settling);
  ahead = null;
  set({ now: null, playing: false, trouble: '', canPeek: false });
  for (const s of [on, off]) {
    if (s.p) s.yt?.stopVideo();
    s.p = s.through = null;
    s.waiting = false;
  }
}

/** A new page: nothing playing, and notes start from 0:00. */
export function reset(): void {
  stop();
  set({ time: 0 });
}

export const pause = () => on.yt?.pauseVideo();
export const resume = () => on.yt?.playVideo();
export const toggle = () => (state.playing ? pause() : resume());
export const skipAhead = () => state.now && void play(state.now, 'random');
export const fromStart = () => state.now && void play(state.now);
export const samePart = () => state.now && void play(state.now, on.spot);
export const peek = () => set({ trouble: '', canPeek: false, curtain: 'open' });
export const seek = (t: number) => {
  on.yt?.seekTo(t, true);
  on.yt?.playVideo();
};
export const currentTime = () => Math.floor(on.yt?.getCurrentTime() || 0);

/** Now its length is known, goes to the spot it was meant to start at. */
function findSpot(s: Slot): void {
  if (!s.p || !s.yt) return;
  const length = s.yt.getDuration() || 0;
  if (length) keepLength(s.p.yt, length);
  // Also for a guess that turned out to be too near the end of a short one.
  const over = length > TAIL && s.spot > (s.p.end || length) - 15;
  if (s.through === null && !over) return;
  s.spot = spotIn(s.p, s.through ?? Math.random(), length) ?? s.p.start ?? 0;
  s.through = null;
  s.yt.seekTo(s.spot, true);
}

function onStateChange(s: Slot, to: number): void {
  if (s === off) {
    if (to === PLAYING) findSpot(s);
    return;
  }
  // Left over from a piece that's been stopped.
  if (!state.now || !s.p) return;
  if (to !== PLAYING) {
    holdClip();
    return set({ playing: false });
  }
  clearTimeout(stall);
  const { now, layout, curtain } = state;
  markPlays(now.id);
  // A peek at a stuck video during Timeline is over once it plays.
  set({ playing: true, trouble: '', canPeek: false, curtain: layout === 'show' && curtain === 'open' ? 'house' : curtain });
  const quiet = s.through !== null;
  findSpot(s);
  if (quiet) s.yt!.unMute();
  runClip();
  lookAhead();
}

/** The site's fault, not the video's. */
const NO_ADDRESS = 153;
function onError(s: Slot, code: number): void {
  if (!s.p) return;
  if (code !== NO_ADDRESS) markBroken(s.p.id, s.p.yt);
  // Said when it's played, if it ever is.
  if (s === off) return void (s.failed = true);
  if (!state.now) return;
  clearTimeout(stall);
  s.p = null;
  if (code === NO_ADDRESS) return set({ trouble: 'Open the site from its web address.', canPeek: false });
  // Not by name, since in a game that's the answer.
  set({ trouble: `Video ${code === 100 ? 'removed' : 'blocked here'}. See which in Pieces.`, canPeek: false });
}

setInterval(() => {
  if (!state.now || !state.playing || on.through !== null || !on.yt) return;
  const time = on.yt.getCurrentTime();
  set({ time });
  if (state.now.end && time >= state.now.end) on.yt.pauseVideo();
}, 400);
