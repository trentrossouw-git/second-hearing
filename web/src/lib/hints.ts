import { shuffle, yearOf } from './text';
import type { Piece } from './types';

/** What each part is worth in Wildcard. A hint takes one point off. */
export const WORTH = { piece: 2, composer: 2, era: 1 } as const;
export type Part = keyof typeof WORTH;

export const most = (p: Piece): number => WORTH.piece + WORTH.composer + (p.era ? WORTH.era : 0);

export function points(p: Piece, marks: Record<Part, boolean>, hints: number): number {
  const got = (Object.keys(WORTH) as Part[]).reduce((n, part) => n + (marks[part] && (part !== 'era' || p.era) ? WORTH[part] : 0), 0);
  return Math.max(0, got - hints);
}

/** "Un sospiro" as "U· s······". Numbers are left out too. */
export const firstLetters = (title: string): string =>
  title.replace(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu, (word) => (/^\p{N}/u.test(word) ? '·'.repeat(word.length) : word[0] + '·'.repeat(word.length - 1)));

/** The right composer among three others, from around the same time where there are enough. */
export function fourComposers(p: Piece, pieces: Piece[]): string[] {
  const year = yearOf(p.year) ?? 1850;
  const away = new Map<string, number>();
  for (const q of pieces) {
    if (q.composer === p.composer) continue;
    away.set(q.composer, Math.min(away.get(q.composer) ?? Infinity, Math.abs((yearOf(q.year) ?? 1850) - year)));
  }
  const nearest = [...away].sort((a, b) => a[1] - b[1]).map(([name]) => name);
  return shuffle([p.composer, ...shuffle(nearest.slice(0, 6)).slice(0, 3)]);
}
