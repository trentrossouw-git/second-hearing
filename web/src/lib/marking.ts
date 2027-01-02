import { plain } from './text';
import type { Era, Piece } from './types';

/** Composers two eras claim. Either is right. */
const BOTH: Record<string, Era[]> = {
  beethoven: ['Classical', 'Romantic'],
  schubert: ['Classical', 'Romantic'],
  satie: ['Impressionist', '20th century on'],
};

/** The same word, give or take a slip of the keyboard. */
export function near(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 2 || a.length < 4) return false;
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length]! <= (a.length > 6 ? 2 : 1);
}

export function okComposer(guess: string, p: Piece): boolean {
  const last =
    plain(p.composer)
      .split(' ')
      .filter((w) => w.length > 2 && w !== 'des')
      .pop() ?? plain(p.composer);
  return plain(guess)
    .split(' ')
    .some((w) => near(w, last));
}

const SKIP = new Set(['the', 'in', 'no', 'mvt', 'movement', 'of', 'a', 'op']);

/** Most of the words right, and every number. */
export function okPiece(guess: string, p: Piece): boolean {
  const words = plain(guess)
    .split(' ')
    .filter((w) => w && !SKIP.has(w));
  const title = plain(p.title).split(' ');
  const hits = words.filter((w) => title.some((t) => near(w, t))).length;
  return words.length > 0 && hits / words.length >= 0.6 && words.filter((w) => /^\d+$/.test(w)).every((n) => title.includes(n));
}

export function okEra(guess: string, p: Piece): boolean {
  if (guess === p.era) return true;
  const names = plain(p.composer).split(' ');
  return Object.entries(BOTH).some(
    ([name, eras]) => names.includes(name) && eras.includes(guess as Era) && eras.includes(p.era as Era),
  );
}
