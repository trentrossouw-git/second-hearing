import { describe, expect, it } from 'vitest';
import { ASKS, LEVELS, answerTo, dealCard, nextAsk } from '../../web/src/lib/bingo';
import { firstLetters, fourComposers, most, points } from '../../web/src/lib/hints';
import { okComposer, okEra, okPiece } from '../../web/src/lib/marking';
import { mostOdd, oddOnes } from '../../web/src/lib/odd';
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
    for (const [players, turns] of [[1, 9], [2, 8], [3, 9], [8, 8]] as const) {
      const d = deal(pieces, players)!;
      expect(d.deck).toHaveLength(turns);
      expect(d.deck).not.toContain(d.first);
    }
    expect(deal(pieces.slice(0, 4), 2)?.deck).toHaveLength(2);
    expect(deal(pieces.slice(0, 2), 2)).toBeNull();
  });
});

describe('wildcard hints', () => {
  it('takes a point for each, and never goes below none', () => {
    const all = { piece: true, composer: true, era: true };
    expect(points(piece({}), all, 0)).toBe(5);
    expect(points(piece({}), all, 2)).toBe(3);
    expect(points(piece({}), { piece: false, composer: false, era: true }, 3)).toBe(0);
    expect([most(piece({ era: '' })), points(piece({ era: '' }), all, 0)]).toEqual([4, 4]);
  });

  it('gives first letters without giving away the number', () => {
    expect(firstLetters('Symphony No. 40, mvt 1')).toBe('S······· N·. ··, m·· ·');
    expect(firstLetters('Épique à Fauré')).toBe('É····· à F····');
  });

  it('offers the right composer and three others', () => {
    const others = ['Bach', 'Haydn', 'Liszt', 'Ravel', 'Mozart'].map((composer, i) => piece({ id: composer, composer, year: String(1700 + i * 40) }));
    const four = fourComposers(piece({}), others);
    expect(new Set(four).size).toBe(4);
    expect(four).toContain('Mozart');
  });
});

describe('bingo', () => {
  it('has 25 squares on every card, and asks nothing a card lacks', () => {
    for (const i of LEVELS.keys()) expect(dealCard(i)).toHaveLength(25);
    expect(dealCard(0)).not.toContain(ASKS.indexOf('Piece'));
    expect(dealCard(2)).not.toContain(ASKS.indexOf('Era'));
  });

  it('asks everything once before repeating, and only what the piece can answer', () => {
    let bag: number[] = [];
    const asked: number[] = [];
    for (let i = 0; i < 5; i++) {
      const next = nextAsk(bag, piece({ lead: 'Violins' }));
      bag = next.bag;
      asked.push(next.ask);
    }
    expect([...asked].sort()).toEqual([0, 1, 2, 3, 4]);
    const bare = piece({ era: '', year: '', lead: '' });
    for (let i = 0; i < 20; i++) expect(answerTo(nextAsk([1, 3], bare).ask, bare)).toBeTruthy();
  });
});

describe('odd one out', () => {
  const many = [
    ...['Grieg', 'Liszt', 'Chopin', 'Brahms', 'Verdi', 'Bizet', 'Weber', 'Elgar'].map((composer) => piece({ id: composer, composer, era: 'Romantic' })),
    ...['Haydn', 'Gluck', 'Clementi', 'Beethoven'].map((composer) => piece({ id: composer, composer, era: 'Classical' })),
  ];

  it('keeps the odd ones outnumbered', () => {
    expect([4, 5, 6, 7, 10].map(mostOdd)).toEqual([1, 2, 2, 3, 3]);
  });

  it('has exactly the odd ones asked for, and never one that could belong', () => {
    for (let i = 0; i < 40; i++) {
      const puzzle = oddOnes(many, 8, 3)!;
      expect(puzzle.pieces).toHaveLength(8);
      expect(new Set(puzzle.pieces.map((p) => p.id)).size).toBe(8);
      expect(puzzle.shared).toBe('Romantic');
      expect(puzzle.pieces.filter((p) => p.era !== 'Romantic').map((p) => p.id).sort()).toEqual([...puzzle.odd].sort());
      expect(puzzle.odd).not.toContain('Beethoven');
    }
  });

  it('says so when nothing has enough in common', () => {
    expect(oddOnes(many.slice(0, 5), 5, 1)).toBeNull();
  });
});
