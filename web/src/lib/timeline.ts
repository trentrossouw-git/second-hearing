import { shuffle, slack, yearOf } from './text';
import type { Piece } from './types';

/** There are ten musicians, and one of them is there from the start. */
const MAX_TURNS = 9;

/**
 * One piece to start from and the rest to place, the same number each. Different
 * years come up first. Null when there aren't enough to go round.
 */
export function deal(pieces: Piece[], players: number): { first: Piece; deck: Piece[]; spare: Piece[] } | null {
  const dated = shuffle(pieces.filter((p) => yearOf(p.year)));
  const seen = new Set<number>();
  const spread = dated.filter((p) => {
    const y = yearOf(p.year)!;
    return !seen.has(y) && seen.add(y);
  });
  const order = [...spread, ...dated.filter((p) => !spread.includes(p))];
  const turns = Math.min(Math.floor((order.length - 1) / players), Math.max(1, Math.floor(MAX_TURNS / players))) * players;
  if (turns < players) return null;
  return { first: order[0]!, deck: order.slice(1, turns + 1), spare: order.slice(turns + 1) };
}

/** Every gap in the line where a piece fits. Vague dates get some leeway. */
export function gapsFor(p: Piece, line: Piece[]): number[] {
  const year = yearOf(p.year)!;
  return [...Array(line.length + 1).keys()].filter((i) => {
    const before = line[i - 1];
    const after = line[i];
    return (
      (!before || yearOf(before.year)! <= year + slack(p.year) + slack(before.year)) &&
      (!after || yearOf(after.year)! >= year - slack(p.year) - slack(after.year))
    );
  });
}

/** The right gap nearest to the one chosen. */
export function nearestGap(p: Piece, line: Piece[], chosen: number): number {
  const fits = gapsFor(p, line).sort((a, b) => Math.abs(a - chosen) - Math.abs(b - chosen));
  return fits[0] ?? line.filter((q) => yearOf(q.year)! < yearOf(p.year)!).length;
}
