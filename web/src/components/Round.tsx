import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useScrollTop } from '../hooks/useScrollTop';
import type { Book } from '../lib/book';
import { update } from '../lib/browser';
import { firstLetters, fourComposers, most, points, type Part } from '../lib/hints';
import { okComposer, okEra, okPiece } from '../lib/marking';
import { play, stop, usePreload, useStage, useSwap } from '../lib/player';
import { listenHref } from '../lib/router';
import { capital } from '../lib/text';
import { ERAS, type Piece } from '../lib/types';
import { Answer } from './Answer';

const PARTS: [Part, string][] = [
  ['piece', 'Piece'],
  ['composer', 'Composer'],
  ['era', 'Era'],
];
type Guess = Record<Part, string>;
type Marks = Record<Part, boolean>;
interface Result {
  p: Piece;
  ok: boolean;
  points: number;
}
interface RoundProps {
  mode: 'test' | 'wildcard';
  deck: Piece[];
  /** Played instead of any that won't play. */
  spare: Piece[];
  book: Book;
}

/** A run of pieces to name, one at a time, marked and then summed up. Wildcard has points, and hints that cost them. */
export function Round({ mode, deck: start, spare: spares, book }: RoundProps) {
  const [deck, setDeck] = useState(start);
  const [spare, setSpare] = useState(spares);
  const [hints, setHints] = useState(0);
  const [i, setI] = useState(0);
  const [guess, setGuess] = useState<Guess | null>(null);
  const [marks, setMarks] = useState<Marks>({ piece: false, composer: false, era: false });
  const [results, setResults] = useState<Result[]>([]);
  const [over, setOver] = useState(false);
  const p = deck[i]!;
  const scored = mode === 'wildcard';

  useStage('', over ? 'ajar' : guess ? 'open' : 'shut');
  useEffect(() => {
    if (over) stop();
    else void play(p, 'random');
  }, [p, over]);
  usePreload(over ? null : deck[i + 1]);
  useScrollTop(i, guess, over);
  const swap = () => {
    const [other, ...rest] = spare;
    setSpare(rest);
    setDeck(other ? deck.map((q, n) => (n === i ? other : q)) : deck.filter((_, n) => n !== i));
  };
  // With no others left, the run is one shorter.
  useSwap(!guess && !over && (spare.length || i + 1 < deck.length) ? swap : null);

  const open = (given: Guess, used: number) => {
    setHints(used);
    setMarks({
      piece: okPiece(given.piece, p),
      composer: okComposer(given.composer, p),
      era: okEra(given.era, p),
    });
    setGuess(given);
  };
  const next = () => {
    const ok = marks.piece && marks.composer;
    setResults((r) => [...r, { p, ok, points: points(p, marks, hints) }]);
    update((s) => ({ log: [...s.log, { at: Date.now(), id: p.id, mode, ok }] }));
    if (i + 1 < deck.length) {
      setI(i + 1);
      setGuess(null);
    } else setOver(true);
  };
  const quit = () => {
    if (results.length) setOver(true);
    else window.location.hash = 'home';
  };

  if (over) return <Summary results={results} scored={scored} />;
  if (!guess) return <Ask key={p.id} piece={p} hints={scored ? book.all : null} place={i + 1} of={deck.length} onOpen={open} onStop={quit} />;
  return (
    <Answer piece={p} book={book}>
      <div className="stack">
        <div className="row marks">
          {PARTS.filter(([part]) => part !== 'era' || p.era).map(([part, label]) => (
            <button
              key={part}
              aria-pressed={marks[part]}
              title={`You said: ${guess[part] || 'nothing'}`}
              onClick={() => setMarks((m) => ({ ...m, [part]: !m[part] }))}
            >
              {label} {marks[part] ? '✓' : '✗'}
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 18 }}>
          <button className="main" onClick={next}>
            {i + 1 < deck.length ? 'Next' : 'Finish'}
          </button>
          {scored && (
            <p>
              {points(p, marks, hints)}/{most(p)}
            </p>
          )}
        </div>
      </div>
    </Answer>
  );
}

interface AskProps {
  piece: Piece;
  place: number;
  of: number;
  /** Pieces to take the other composers from, or null for no hints. */
  hints: Piece[] | null;
  onOpen: (guess: Guess, hints: number) => void;
  onStop: () => void;
}

function Ask({ piece, place, of, hints, onOpen, onStop }: AskProps) {
  const [era, setEra] = useState('');
  const [used, setUsed] = useState<Partial<Record<Part, ReactNode>>>({});
  const composer = useRef<HTMLInputElement>(null);
  const hint = (part: Part, label: string, make: () => ReactNode) =>
    hints && (
      <div className="hint" role="status">
        {used[part] ?? (
          <button type="button" className="text" onClick={() => setUsed((u) => ({ ...u, [part]: make() }))}>
            {label} (−1)
          </button>
        )}
      </div>
    );
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // On a phone this would bring up the keyboard over the stage.
    if (window.innerWidth > 900) first.current?.focus({ preventScroll: true });
  }, []);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    onOpen({ piece: String(form.get('piece')), composer: String(form.get('composer')), era }, Object.keys(used).length);
  };
  return (
    <>
      <form id="guess" className="stack" onSubmit={submit}>
        <div>
          <label>
            Piece
            <input ref={first} name="piece" autoComplete="off" />
          </label>
          {hint('piece', 'First letters', () => firstLetters(piece.title))}
        </div>
        <div>
          <label>
            Composer
            <input ref={composer} name="composer" autoComplete="off" />
          </label>
          {hint('composer', 'Four composers', () => (
            <div className="row">
              {fourComposers(piece, hints ?? []).map((name) => (
                <button key={name} type="button" onClick={() => composer.current && (composer.current.value = name)}>
                  {name}
                </button>
              ))}
            </div>
          ))}
        </div>
        {piece.era && (
          <div>
            <div className="row" role="group" aria-label="Era">
              {ERAS.map((e) => (
                <button key={e} type="button" aria-pressed={era === e} onClick={() => setEra(e)}>
                  {e.replace(' on', '')}
                </button>
              ))}
            </div>
            {piece.year && hint('era', 'Year', () => capital(piece.year))}
          </div>
        )}
      </form>
      <div className="stack" style={{ gap: 34 }}>
        <Count n={place} of={of} />
        <div className="row">
          <button className="main" form="guess">
            Open
          </button>
          <button className="text" style={{ padding: '0 14px' }} onClick={onStop}>
            Stop
          </button>
        </div>
      </div>
    </>
  );
}

function Count({ n, of }: { n: number; of: number }) {
  return (
    <p className="huge" style={{ fontWeight: 500 }}>
      {n}
      <span>/{of}</span>
    </p>
  );
}

function Summary({ results, scored }: { results: Result[]; scored: boolean }) {
  const total = (of: (r: Result) => number) => results.reduce((n, r) => n + of(r), 0);
  return (
    <>
      <div className="short">
        {results.map(({ p, ok, points: got }) => (
          <div key={p.id} className="piece">
            <span className="what" style={{ fontSize: 18 }}>
              <a href={listenHref(p.id)}>{p.title}</a>
            </span>
            <span className={ok ? 'soft' : 'err'}>{scored ? `${got}/${most(p)}` : ok ? '✓' : '✗'}</span>
          </div>
        ))}
      </div>
      <div className="stack" style={{ gap: 30 }}>
        {scored ? (
          <Count n={total((r) => r.points)} of={total((r) => most(r.p))} />
        ) : (
          <Count n={results.filter((r) => r.ok).length} of={results.length} />
        )}
        <div className="row">
          <a className="pill main" href="#home">
            Done
          </a>
        </div>
      </div>
    </>
  );
}
