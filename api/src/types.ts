export interface Env {
  DB: D1Database;
  /** Web addresses whose pages may call the API, separated by spaces. */
  APP_ORIGINS: string;
  /** Lets its holder change the shared lists. */
  EDIT_KEY?: string;
  /** Works out what a YouTube video is. Left out of `npm run dev` and the end-to-end tests. */
  AI?: Ai;
  LOOKUP_MODEL: string;
  /** Stand-ins for the model and YouTube. Only set by the end-to-end tests. */
  AI_TEST_URL?: string;
  YOUTUBE_TEST_URL?: string;
}

// ── Everything below is what the API returns. web/src/lib/types.ts has its own
// copy, and api/tests/contract.test.ts fails if the two drift apart.

export const ERAS = ['Renaissance', 'Baroque', 'Classical', 'Romantic', 'Impressionist', '20th century on'] as const;
export type Era = (typeof ERAS)[number];

export interface SharedPiece {
  /** From the composer and title it was added with. Never changes. */
  id: string;
  title: string;
  composer: string;
  year: string;
  era: Era | '';
  /** Which week of the plan, or null when it isn't on it. */
  week: number | null;
  /** A YouTube video's id. */
  yt: string;
  /** Seconds. An end of 0 is the end of the video. */
  start: number;
  end: number;
  lead: string;
  inst: string;
  wiki: string;
  recording: string;
  /** Beats a minute, or 0. */
  bpm: number;
  /** When it last changed, in milliseconds. */
  at: number;
  lists: string[];
}

export interface SharedNote {
  piece: string;
  /** Seconds into the piece. */
  t: number;
  text: string;
  /** When it was written, in milliseconds. Also its id. */
  at: number;
}

export interface Library {
  pieces: SharedPiece[];
  notes: SharedNote[];
}

export interface AddResult {
  added: number;
  already: number;
}

/** A YouTube video, as YouTube describes it. */
export interface Video {
  title: string;
  channel: string;
}

/** What a video probably is, for someone to check. Empty where it isn't known. */
export interface Guess {
  title: string;
  composer: string;
  year: string;
  era: Era | '';
  recording: string;
  lead: string;
  inst: string;
}

export interface Lookup {
  video: Video;
  guess: Guess | null;
  /** Why there's no guess, or ''. */
  problem: string;
}
