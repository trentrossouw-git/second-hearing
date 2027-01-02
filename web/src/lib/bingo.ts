import { shuffle, yearOf } from './text';
import type { Piece } from './types';

export const ASKS = ['Composer', 'Era', 'Piece', 'Year', 'Lead instrument'] as const;
const [COMPOSER, ERA, PIECE, YEAR, LEAD] = [0, 1, 2, 3, 4] as const;

export interface Level {
  name: string;
  /** How close a year has to be. */
  within: number;
  /** How many squares of each, in the order of ASKS. Some cards have none of some. */
  squares: readonly [number, number, number, number, number];
}
export const LEVELS: readonly Level[] = [
  { name: 'Easy', within: 50, squares: [4, 8, 0, 6, 7] },
  { name: 'Medium', within: 20, squares: [5, 5, 5, 5, 5] },
  { name: 'Hard', within: 5, squares: [9, 0, 9, 7, 0] },
];

export const dealCard = (level: number): number[] => shuffle(LEVELS[level]!.squares.flatMap((n, ask) => Array<number>(n).fill(ask)));
export const askLabel = (ask: number, level: number): string => (ask === YEAR ? `Year within ${LEVELS[level]!.within}` : ASKS[ask]!);

/** What a piece says to each question. '' when we don't know, so it isn't asked. */
export function answerTo(ask: number, p: Piece): string {
  if (ask === COMPOSER) return p.composer;
  if (ask === ERA) return p.era;
  if (ask === PIECE) return p.title;
  if (ask === YEAR) return yearOf(p.year) ? p.year : '';
  return ask === LEAD ? (p.lead ?? '') : '';
}

/** The next question: each comes up once before any comes up again, unless the piece can't answer it. */
export function nextAsk(bag: number[], p: Piece): { ask: number; bag: number[] } {
  const left = bag.some((a) => answerTo(a, p)) ? bag : [...bag, ...shuffle(ASKS.map((_, i) => i))];
  const at = left.findIndex((a) => answerTo(a, p));
  return { ask: left[at]!, bag: left.filter((_, i) => i !== at) };
}
