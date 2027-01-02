import { describe, expect, it } from 'vitest';
import { makeBook, mergePieces } from '../../web/src/lib/book';
import type { BrowserState } from '../../web/src/lib/browser';
import type { LocalPiece, SharedPiece } from '../../web/src/lib/types';

const shared = (id: string, more: Partial<SharedPiece> = {}): SharedPiece => ({
  id, title: id, composer: 'Someone', year: '1800', era: 'Romantic', week: null, yt: 'aaaaaaaaaaa', start: 0, end: 0,
  lead: 'Piano', inst: '', wiki: '', recording: '', bpm: 0, at: 0, lists: [], ...more,
}); // prettier-ignore
const local = (more: Partial<LocalPiece> = {}): LocalPiece => ({
  title: 'Mine', composer: 'Someone', year: '', era: '', yt: 'bbbbbbbbbbb', at: 100, ...more,
}); // prettier-ignore
const browser = (more: Partial<BrowserState> = {}): BrowserState => ({
  pieces: {}, notes: [], gone: {}, log: [], heard: {}, off: {}, names: [], card: null, ...more,
}); // prettier-ignore
const one = (p: SharedPiece, s: Partial<BrowserState> = {}, editor = false) =>
  mergePieces({ pieces: [p], notes: [] }, browser(s), editor)[0];

describe('putting the shared lists and a browser together', () => {
  it('puts a piece with a week on the plan, and the rest on their lists', () => {
    expect(one(shared('a', { week: 2 }))).toMatchObject({ week: 2, lists: ['Plan'], own: true });
    expect(one(shared('a', { lists: ['Trent'] }))).toMatchObject({ unseen: true, lists: ['Trent'], own: false });
    expect(one(shared('a', { week: 2, lists: ['Trent'] }))).toMatchObject({ lists: ['Plan', 'Trent'] });
  });

  it('on the plan, keeps whichever changed last', () => {
    const pieces = { a: local({ week: 5 }) };
    expect(one(shared('a', { week: 2, at: 50 }), { pieces })).toMatchObject({ title: 'Mine', week: 5, shared: true });
    expect(one(shared('a', { week: 2, at: 150 }), { pieces })).toMatchObject({ title: 'a', week: 2 });
  });

  it('on a list, the shared details win and the browser fills the gaps', () => {
    const pieces = { a: local({ week: 5, wiki: 'Article' }) };
    expect(one(shared('a', { lists: ['Trent'] }), { pieces })).toMatchObject({
      title: 'a', yt: 'aaaaaaaaaaa', wiki: 'Article', week: 5, lists: ['Plan', 'Trent'],
    }); // prettier-ignore
  });

  it('drops a planned piece deleted here, until it changes for everyone', () => {
    expect(one(shared('a', { week: 2, at: 50 }), { gone: { a: 60 } })).toBeUndefined();
    expect(one(shared('a', { week: 2, at: 70 }), { gone: { a: 60 } })).toBeDefined();
    expect(one(shared('a', { lists: ['Trent'] }), { gone: { a: 60 } })).toBeDefined();
  });

  it('shows a listed piece with nothing to play only to an editor', () => {
    const p = shared('a', { lists: ['Trent'], yt: '' });
    expect(one(p)).toBeUndefined();
    expect(one(p, {}, true)).toBeDefined();
  });

  it('puts the plan first, and joins notes without repeats', () => {
    const note = { piece: 'a', t: 9, text: 'Oboe', at: 1 };
    const book = makeBook(
      { pieces: [shared('b', { lists: ['Trent'] }), shared('a', { week: 1 })], notes: [note] },
      browser({ notes: [note, { ...note, t: 3, at: 2 }, { ...note, at: 3 }], gone: { n3: 1 } }),
    );
    expect(book.listNames).toEqual(['Plan', 'Trent']);
    expect(book.notesFor('a').map((n) => n.at)).toEqual([2, 1]);
  });
});
