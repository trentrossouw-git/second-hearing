import { REFERENCE } from '../data/reference';
import type { BrowserState } from './browser';
import { plain, shuffle } from './text';
import type { Library, LocalPiece, Note, Piece } from './types';

const reference = Object.fromEntries(Object.entries(REFERENCE).map(([k, v]) => [plain(k), v]));
const referenceFor = (p: { composer: string; title: string }) => reference[plain(`${p.composer} ${p.title}`)];

/** Fills in instruments and the Wikipedia article for pieces we know about. */
export function enrich<T extends LocalPiece>(p: T): T {
  const r = referenceFor(p);
  return r ? { ...p, lead: p.lead || r[0], inst: p.inst || r[1], wiki: p.wiki || r[2] } : p;
}

export const tempoOf = (p: Piece): number => p.bpm || referenceFor(p)?.[3] || 84;

/**
 * Puts the shared lists and this browser's own changes together.
 *
 * On the plan, whichever changed last wins, so anyone can adjust a planned piece
 * for themselves. On the lists, what's shared wins.
 */
export function mergePieces(library: Library, s: BrowserState, editor = false): Piece[] {
  const m = new Map<string, Piece>();
  for (const { week, at, ...p } of library.pieces) {
    if (week === null) continue;
    m.set(p.id, enrich({ ...p, week, at, lists: ['Plan', ...p.lists], shared: true, own: true }));
  }
  for (const [id, p] of Object.entries(s.pieces)) {
    const shared = m.get(id);
    if (shared && (p.at ?? 0) < (shared.at ?? 0)) continue;
    const lists = [p.unseen ? 'Wildcards' : 'Plan', ...(shared?.lists ?? []).filter((n) => n !== 'Plan')];
    m.set(id, { ...p, id, lists, shared: !!shared, own: true });
  }
  for (const [id, p] of m) if ((s.gone[id] ?? -1) >= (p.at ?? 0)) m.delete(id);

  for (const { week, ...p } of library.pieces) {
    if (week !== null) continue;
    const old = m.get(p.id);
    // Nothing to play yet. Only someone who can add the recording needs to see it.
    if (!p.yt && !old?.yt && !editor) continue;
    // Details missing from the shared copy are filled in from this browser's.
    const known = Object.fromEntries(Object.entries(p).filter(([, v]) => v));
    const merged: Piece = {
      ...p,
      ...old,
      ...known,
      lists: [...new Set([...(old?.lists ?? []).filter((n) => n !== 'Wildcards'), ...p.lists])],
      shared: true,
      own: false,
    };
    if (p.yt) Object.assign(merged, { start: p.start, end: p.end });
    if (merged.week) delete merged.unseen;
    else merged.unseen = true;
    m.set(p.id, enrich(merged));
  }
  return [...m.values()];
}

/** Everything the pages ask about pieces. */
export interface Book {
  all: Piece[];
  planned: Piece[];
  unseen: Piece[];
  byId: (id: string) => Piece | undefined;
  notesFor: (id: string) => Note[];
  isSharedNote: (at: number) => boolean;
  /** Lists with something to play, the plan first. */
  listNames: string[];
}

export const ready = (pieces: Piece[]): Piece[] => pieces.filter((p) => p.yt);

export function makeBook(library: Library, s: BrowserState, editor = false): Book {
  const all = mergePieces(library, s, editor);
  const byId = new Map(all.map((p) => [p.id, p]));
  const notes = new Map([...library.notes, ...s.notes].map((n) => [n.at, n]));
  const shared = new Set(library.notes.map((n) => n.at));
  return {
    all,
    planned: all.filter((p) => !p.unseen),
    unseen: all.filter((p) => p.unseen),
    byId: (id) => byId.get(id),
    notesFor: (id) =>
      [...notes.values()].filter((n) => n.piece === id && !s.gone[`n${n.at}`]).sort((a, b) => a.t - b.t),
    isSharedNote: (at) => shared.has(at),
    listNames: [...new Set(ready(all).flatMap((p) => p.lists))].sort(
      (a, b) => Number(b === 'Plan') - Number(a === 'Plan'),
    ),
  };
}

// ── Choosing what to play ───────────────────────────────────────────────────

/** Wildcards stay hidden until they've been heard or tested. */
export const met = (s: BrowserState, id: string): boolean => !!s.heard[id] || s.log.some((x) => x.id === id);

/** Lowest for the pieces heard least. */
export const fresh = (s: BrowserState, id: string): number =>
  s.log.filter((x) => x.id === id).length * 2 + (s.heard[id] ? 1 : 0);

/** Playable pieces from the lists that are switched on, shuffled. */
export const pool = (book: Book, s: BrowserState, only: (p: Piece) => boolean = () => true): Piece[] =>
  shuffle(ready(book.all).filter((p) => only(p) && p.lists.some((n) => !s.off[n])));

/** Some earlier pieces to go over, leaning towards ones got wrong, not tried, or not tried lately. */
export function older(s: BrowserState, pieces: Piece[], n: number): Piece[] {
  const weight = (p: Piece) => {
    const last = s.log.filter((x) => x.id === p.id).at(-1);
    if (!last) return 4;
    return (last.ok ? 1 : 5) + Math.min(6, (Date.now() - last.at) / 6048e5) * 0.5;
  };
  return pieces
    .map((p) => [Math.random() ** (1 / weight(p)), p] as const)
    .sort((a, b) => b[0] - a[0])
    .slice(0, n)
    .map((x) => x[1]);
}
