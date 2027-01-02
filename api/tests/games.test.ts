import { describe, expect, it } from 'vitest';
import { okComposer, okEra, okPiece } from '../../web/src/lib/marking';
import { yearOf } from '../../web/src/lib/text';
import { deal, gapsFor, nearestGap } from '../../web/src/lib/timeline';
import type { Piece } from '../../web/src/lib/types';
import { fullName } from '../../web/src/lib/wikipedia';

const piece = (more: Partial<Piece>): Piece => ({
  id: 'x', title: 'Symphony No. 40, mvt 1', composer: 'Mozart', year: '1788', era: 'Classical', yt: 'a', lists: [], shared: true, own: false, ...more,
}); // prettier-ignore

describe('marking', () => {
  it('forgives spelling but not the wrong number', () => {
    expect(okPiece('symphny 40', piece({}))).toBe(true);
    expect(okPiece('symphony 41', piece({}))).toBe(false);
    expect(okPiece('', piece({}))).toBe(false);
    expect(okComposer('Motzart', piece({}))).toBe(true);
    expect(okComposer('Dvorak', piece({ composer: 'Dvořák' }))).toBe(true);
    expect(okComposer('Bach', piece({}))).toBe(false);
  });

  it('accepts either era for composers between two', () => {
    expect(okEra('Romantic', piece({ composer: 'Beethoven' }))).toBe(true);
    expect(okEra('Romantic', piece({}))).toBe(false);
  });

  it('expands surnames, but not onto the wrong person', () => {
    expect(fullName('R. Schumann')).toBe('Robert Schumann');
    expect(fullName('Clara Schumann')).toBe('Clara Schumann');
    expect(fullName('J. Strauss II')).toBe('Johann Strauss II');
  });
});

describe('timeline', () => {
  const at = (...years: string[]) => years.map((year, i) => piece({ id: String(i), year }));

  it('reads vague years', () => {
    expect(['1741', 'pub. 1725', 'early 1700s', 'late 1600s', 'unknown'].map(yearOf)).toEqual([1741, 1725, 1715, 1680, null]);
  });

  it('finds the gaps a piece fits, both sides of the same year', () => {
    const line = at('1800', '1850', '1900');
    expect(gapsFor(piece({ year: '1820' }), line)).toEqual([1]);
    expect(gapsFor(piece({ year: '1850' }), line)).toEqual([1, 2]);
    expect(nearestGap(piece({ year: '1820' }), line, 3)).toBe(1);
  });

  it('deals everyone the same number of turns, or nobody any', () => {
    const pieces = at(...Array.from({ length: 20 }, (_, i) => String(1800 + i)));
    for (const [players, turns] of [[1, 7], [2, 6], [3, 6], [7, 7]] as const) {
      const d = deal(pieces, players)!;
      expect(d.deck).toHaveLength(turns);
      expect(d.deck).not.toContain(d.first);
    }
    expect(deal(pieces.slice(0, 4), 2)?.deck).toHaveLength(2);
    expect(deal(pieces.slice(0, 2), 2)).toBeNull();
  });
});
