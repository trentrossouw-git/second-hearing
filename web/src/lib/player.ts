import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { markBroken, markPlays } from './browser';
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
let yt: YtPlayer | null = null;
let loading: Promise<void> | null = null;
/** Jump this far through, from 0 to 1, once the length is known. Muted until then. */
let jump: number | null = null;
/** How much of a clip is left, and when it last started sounding. */
let clip: { left: number; since: number; timer?: ReturnType<typeof setTimeout> } | null = null;
/** Where it last started, for "Same part". */
let spot = 0;
let stall: ReturnType<typeof setTimeout> | undefined;

const loadYt = () =>
  (loading ??= new Promise<void>((done) => {
    window.onYouTubeIframeAPIReady = () => {
      const player = new window.YT!.Player('yt', {
        playerVars: { rel: 0, playsinline: 1, origin: location.origin },
        events: {
          onReady: () => {
            yt = player;
            set({ loaded: true });
            done();
          },
          onStateChange,
          onError,
        },
      });
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      loading = null;
      set({ trouble: 'YouTube didn’t load.', canPeek: false });
    };
    document.head.append(script);
  }));

/** Starts a piece at its beginning, at a given second, or somewhere random. */
export async function play(p: Piece, at?: number | 'random'): Promise<void> {
  endClip();
  await load(p, at);
}

async function load(p: Piece, at?: number | 'random', through = Math.random()): Promise<void> {
  clearTimeout(stall);
  set({ now: p, trouble: '', canPeek: false });
  jump = at === 'random' ? through : null;
  spot = typeof at === 'number' ? at : (p.start ?? 0);
  await loadYt();
  if (state.now !== p || !yt) return;
  if (jump !== null) yt.mute();
  else yt.unMute();
  yt.loadVideoById({ videoId: p.yt, startSeconds: spot });
  clearTimeout(stall);
  stall = setTimeout(() => set({ trouble: 'Not playing?', canPeek: true }), 8000);
}

/** Plays this many seconds from a spot partway through, which stays the same each time. */
export async function playClip(p: Piece, through: number, seconds: number): Promise<void> {
  endClip();
  clip = { left: seconds * 1000, since: 0 };
  set({ clip: true });
  if (state.now !== p || !yt || jump !== null || state.trouble) return load(p, 'random', through);
  const already = state.playing;
  yt.seekTo(spot, true);
  yt.playVideo();
  // Nothing tells us it's started if it never stopped.
  if (already) runClip();
}
function runClip(): void {
  if (!clip || clip.since) return;
  clip.since = performance.now();
  clip.timer = setTimeout(() => {
    clip = null;
    yt?.pauseVideo();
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

/** Fetches YouTube's player ahead of time. */
export const warmUp = () => void loadYt();

export function stop(): void {
  endClip();
  clearTimeout(stall);
  jump = null;
  set({ now: null, playing: false, trouble: '', canPeek: false });
  yt?.stopVideo();
}

/** A new page: nothing playing, and notes start from 0:00. */
export function reset(): void {
  stop();
  set({ time: 0 });
}

export const pause = () => yt?.pauseVideo();
export const resume = () => yt?.playVideo();
export const toggle = () => (state.playing ? pause() : resume());
export const skipAhead = () => state.now && void play(state.now, 'random');
export const fromStart = () => state.now && void play(state.now);
export const samePart = () => state.now && void play(state.now, spot);
export const peek = () => set({ trouble: '', canPeek: false, curtain: 'open' });
export const seek = (t: number) => {
  yt?.seekTo(t, true);
  yt?.playVideo();
};
export const currentTime = () => Math.floor(yt?.getCurrentTime() || 0);

function onStateChange(e: { data: number }): void {
  if (e.data !== PLAYING) {
    holdClip();
    return set({ playing: false });
  }
  clearTimeout(stall);
  const { now, layout, curtain } = state;
  if (now) markPlays(now.id);
  // A peek at a stuck video during Timeline is over once it plays.
  set({ playing: true, trouble: '', canPeek: false, curtain: layout === 'show' && curtain === 'open' ? 'house' : curtain });
  if (jump !== null && now && yt) {
    const start = now.start ?? 0;
    const end = now.end || yt.getDuration() || 0;
    spot = Math.floor(start + jump * Math.max(0, end - start - 40));
    jump = null;
    yt.seekTo(spot, true);
    yt.unMute();
  }
  runClip();
}

/** The site's fault, not the video's. */
const NO_ADDRESS = 153;
function onError(e: { data: number }): void {
  if (!state.now) return;
  clearTimeout(stall);
  if (e.data === NO_ADDRESS) return set({ trouble: 'Open the site from its web address.', canPeek: false });
  markBroken(state.now.id, state.now.yt);
  // Not by name, since in a game that's the answer.
  set({ trouble: `Video ${e.data === 100 ? 'removed' : 'blocked here'}. See which in Pieces.`, canPeek: false });
}

setInterval(() => {
  if (!state.now || !state.playing || jump !== null || !yt) return;
  const time = yt.getCurrentTime();
  set({ time });
  if (state.now.end && time >= state.now.end) yt.pauseVideo();
}, 400);
