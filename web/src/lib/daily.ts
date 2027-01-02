import { okPiece } from './marking';
import type { Piece } from './types';

/** How much of it you hear on each try, in seconds. */
export const CLIPS = [1, 2, 5, 10, 20] as const;

/** The first day there was one. Every day is worked out from here, so nobody needs to be told which piece it is. */
const FIRST = '2027-01-02';
const DAY = 24 * 60 * 60 * 1000;
/** A piece stays away for this many days, when there are enough others. */
const REST = 10;

const key = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Today where they are, as 2027-01-02. */
export function today(now = new Date()): string {
  return key(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

/** The same number from 0 to 1 for the same words, on every device. */
export function chance(words: string): number {
  let h = 0x811c9dc5;
  for (const c of words) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}
const draw = <T,>(from: T[], name: (x: T) => string, day: string): T[] =>
  [...from].sort((a, b) => chance(day + name(a)) - chance(day + name(b)) || name(a).localeCompare(name(b)));

/**
 * The day's piece, the same for everyone. It picks one of the lists and then a piece from it, so a short list comes up as
 * often as a long one. Pieces join the day after they're added, so adding one never changes today's.
 *
 * Without `instead`, for videos that won't play here, it's the one that everyone else has.
 */
export function pieceOfDay(pieces: Piece[], day: string, instead: string[] = []): Piece | null {
  const all = pieces.filter((p) => p.shared && p.yt);
  const recent: string[] = [];
  for (let time = Date.parse(FIRST); ; time += DAY) {
    const date = key(Math.min(time, Date.parse(day)));
    const older = all.filter((p) => key(p.at ?? 0) < date);
    const from = older.length ? older : all;
    if (!from.length) return null;
    const rest = Math.min(REST, Math.floor(from.length / 2));
    const rested = from.filter((p) => !recent.slice(0, rest).includes(p.id));
    const [list] = draw([...new Set(rested.flatMap((p) => p.lists))], (name) => name, date);
    const [piece] = draw(rested.filter((p) => !list || p.lists.includes(list)), (p) => p.id, date);
    if (time >= Date.parse(day)) {
      if (!instead.length) return piece ?? null;
      return draw(from, (p) => p.id, date).find((p) => p.id !== piece?.id && !instead.includes(p.id)) ?? null;
    }
    if (piece) recent.unshift(piece.id);
  }
}

/** How far through the recording the clips start: never the very beginning, which is often silence, or the end. */
export const spotOfDay = (day: string, p: Piece): number => 0.08 + chance(`${day}spot${p.id}`) * 0.62;

export type Mark = 'right' | 'composer' | 'wrong' | 'skip';

/** Another recording of the same piece counts. */
export function markGuess(guess: Piece | undefined, p: Piece): Mark {
  if (!guess) return 'skip';
  if (guess.id === p.id) return 'right';
  if (guess.composer !== p.composer) return 'wrong';
  return okPiece(guess.title, p) || okPiece(p.title, guess) ? 'right' : 'composer';
}

const SQUARE: Record<Mark, string> = { right: '🟩', composer: '🟨', wrong: '🟥', skip: '⬛' };
export const longDay = (day: string): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export const shareText = (day: string, marks: Mark[], url: string): string =>
  `Second Hearing, ${longDay(day)}\n${marks.map((m) => SQUARE[m]).join('')}\n${url}`;
