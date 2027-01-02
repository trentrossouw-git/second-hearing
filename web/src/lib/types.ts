// What the API returns. Written out by hand so the two halves stay independent;
// api/tests/contract.test.ts fails if this and api/src/types.ts drift apart.

export const ERAS = ['Renaissance', 'Baroque', 'Classical', 'Romantic', 'Impressionist', '20th century on'] as const;
export type Era = (typeof ERAS)[number];

export interface SharedPiece {
  id: string;
  title: string;
  composer: string;
  year: string;
  era: Era | '';
  week: number | null;
  yt: string;
  start: number;
  end: number;
  lead: string;
  inst: string;
  wiki: string;
  recording: string;
  bpm: number;
  at: number;
  lists: string[];
}

export interface SharedNote {
  piece: string;
  t: number;
  text: string;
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

// ── Only in the browser ─────────────────────────────────────────────────────

export type Note = SharedNote;

/** A piece as this browser keeps it. Some were saved before a field existed. */
export interface LocalPiece {
  title: string;
  composer: string;
  year: string;
  era: Era | '';
  /** On the plan, or else `unseen`. */
  week?: number;
  unseen?: boolean;
  yt: string;
  start?: number;
  end?: number;
  lead?: string;
  inst?: string;
  wiki?: string;
  recording?: string;
  bpm?: number;
  at?: number;
}

/** A piece with the shared lists and this browser's own changes put together. */
export interface Piece extends LocalPiece {
  id: string;
  /** Includes "Plan" when it's on the plan, and "Wildcards" when it's only in this browser. */
  lists: string[];
  /** In the database, so everyone has it. */
  shared: boolean;
  /** Can be changed here without the edit key, for this browser only. */
  own: boolean;
}
