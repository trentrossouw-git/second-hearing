import { okEra } from './marking';
import { shuffle } from './text';
import type { Piece } from './types';
import { fullName } from './wikipedia';

export interface Puzzle {
  kind: 'composer' | 'era';
  /** What the rest have in common. */
  shared: string;
  /** In the order they stand. */
  pieces: Piece[];
  odd: string[];
  /** More that would fit, if one won't play. */
  spare: { same: Piece[]; odd: Piece[] };
}

/** The odd ones have to be outnumbered, or nobody could say which they are. */
export const mostOdd = (pieces: number): number => Math.min(3, Math.floor((pieces - 1) / 2));

/** A small line-up shares a composer and a big one an era, where there are enough to choose between. */
const SMALL = 5;

/** Null when nothing has enough in common. */
export function oddOnes(pieces: Piece[], count: number, odd: number): Puzzle | null {
  const makes: (() => Puzzle)[][] = [[], []];
  const same = (kind: Puzzle['kind'], key: string) => pieces.filter((p) => p[kind] === key);
  for (const [i, kind] of (['composer', 'era'] as const).entries()) {
    for (const key of new Set(pieces.map((p) => p[kind]))) {
      if (!key) continue;
      const group = same(kind, key);
      // Beethoven is fairly called Classical or Romantic, so he can't be odd among either.
      const others = pieces.filter((p) => p[kind] && p[kind] !== key && (kind === 'composer' || !okEra(key, p)));
      if (group.length < count - odd || others.length < odd) continue;
      makes[i]!.push(() => {
        const g = shuffle(group);
        const o = shuffle(others);
        const chosen = o.slice(0, odd);
        return {
          kind,
          shared: kind === 'composer' ? fullName(key) : key,
          pieces: shuffle([...g.slice(0, count - odd), ...chosen]),
          odd: chosen.map((p) => p.id),
          spare: { same: g.slice(count - odd), odd: o.slice(odd) },
        };
      });
    }
  }
  const [byComposer, byEra] = makes as [(() => Puzzle)[], (() => Puzzle)[]];
  // With only one composer to choose, it would be the same answer every time.
  const from = count <= SMALL && byComposer.length > 2 ? byComposer : count > SMALL && byEra.length ? byEra : [...byComposer, ...byEra];
  return shuffle(from)[0]?.() ?? null;
}
