import { describe, expect, it } from 'vitest';
import { chance, markGuess, pieceOfDay, shareText, today } from '../../web/src/lib/daily';
import type { Piece } from '../../web/src/lib/types';

const piece = (id: string, list: string, at = 0, rest: Partial<Piece> = {}): Piece =>
  ({ id, title: id, composer: id, year: '', era: '', yt: id, lists: [list], shared: true, own: false, at, ...rest });
const pieces = [...Array.from({ length: 20 }, (_, i) => piece(`t${i}`, 'Trent')), piece('a0', 'Allan'), piece('a1', 'Allan'), ...Array.from({ length: 6 }, (_, i) => piece(`p${i}`, 'Plan'))];
const days = Array.from({ length: 90 }, (_, i) => new Date(Date.UTC(2027, 0, 2 + i)).toISOString().slice(0, 10));

describe('piece of the day', () => {
  it('is the same whatever order the pieces come in, and only for shared ones', () => {
    for (const day of days) expect(pieceOfDay([...pieces].reverse(), day)?.id).toBe(pieceOfDay(pieces, day)?.id);
    expect(pieceOfDay([piece('x', 'Trent', 0, { shared: false })], days[0]!)).toBeNull();
  });

  it('gives short lists their turn and rests a piece for ten days', () => {
    const ids = days.map((day) => pieceOfDay(pieces, day)!.id);
    ids.forEach((id, i) => expect(ids.slice(Math.max(0, i - 10), i)).not.toContain(id));
    expect(ids.filter((id) => id.startsWith('a')).length).toBeGreaterThan(6);
    expect(new Set(ids).size).toBeGreaterThan(20);
  });

  it("doesn't change today when a piece is added today", () => {
    for (const day of days.slice(0, 30)) {
      const added = piece('new', 'Sam', Date.parse(day) + 5 * 3600 * 1000);
      expect(pieceOfDay([...pieces, added], day)?.id).toBe(pieceOfDay(pieces, day)?.id);
    }
    const later = days.slice(5).map((day) => pieceOfDay([...pieces, piece('new', 'Sam', Date.parse(days[4]!))], day)?.id);
    expect(later).toContain('new');
  });

  it('offers another when a video will not play', () => {
    const first = pieceOfDay(pieces, days[3]!)!;
    const second = pieceOfDay(pieces, days[3]!, [first.id])!;
    const third = pieceOfDay(pieces, days[3]!, [first.id, second.id])!;
    expect(new Set([first.id, second.id, third.id]).size).toBe(3);
  });

  it('marks guesses, and shares them as squares', () => {
    const p = piece('e1', 'Trent', 0, { composer: 'Finzi', title: 'Eclogue' });
    const marks = [undefined, piece('b', 'x'), piece('f', 'x', 0, { composer: 'Finzi', title: 'Five Bagatelles' }), piece('e2', 'x', 0, { composer: 'Finzi', title: 'Eclogue for Piano and Strings' })].map((g) => markGuess(g, p));
    expect(marks).toEqual(['skip', 'wrong', 'composer', 'right']);
    expect(shareText('2027-01-02', marks, 'https://x.test/')).toBe('Second Hearing, 2 January\n⬛🟥🟨🟩\nhttps://x.test/');
  });

  it('goes by their own clock, and spreads evenly', () => {
    expect(today(new Date(2027, 0, 9, 23, 59))).toBe('2027-01-09');
    const mean = days.reduce((n, d) => n + chance(d), 0) / days.length;
    expect(mean).toBeGreaterThan(0.4);
    expect(mean).toBeLessThan(0.6);
  });
});
