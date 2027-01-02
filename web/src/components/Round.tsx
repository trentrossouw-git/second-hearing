import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useScrollTop } from '../hooks/useScrollTop';
import type { Book } from '../lib/book';
import { update } from '../lib/browser';
import { okComposer, okEra, okPiece } from '../lib/marking';
import { play, stop, useStage } from '../lib/player';
import { listenHref } from '../lib/router';
import { ERAS, type Piece } from '../lib/types';
import { Answer } from './Answer';

type Part = 'piece' | 'composer' | 'era';
const PARTS: [Part, string][] = [
  ['piece', 'Piece'],
  ['composer', 'Composer'],
  ['era', 'Era'],
];
type Guess = Record<Part, string>;
type Marks = Record<Part, boolean>;

/** A run of pieces to name, one at a time, marked and then summed up. */
export function Round({ mode, deck, book }: { mode: 'test' | 'wildcard'; deck: Piece[]; book: Book }) {
  const [i, setI] = useState(0);
  const [guess, setGuess] = useState<Guess | null>(null);
  const [marks, setMarks] = useState<Marks>({ piece: false, composer: false, era: false });
  const [results, setResults] = useState<{ p: Piece; ok: boolean }[]>([]);
  const [over, setOver] = useState(false);
  const p = deck[i]!;

  useStage('', over ? 'ajar' : guess ? 'open' : 'shut');
  useEffect(() => {
    if (over) stop();
    else void play(p, 'random');
  }, [p, over]);
  useScrollTop(i, guess, over);

  const open = (given: Guess) => {
    setMarks({
      piece: okPiece(given.piece, p),
      composer: okComposer(given.composer, p),
      era: okEra(given.era, p),
    });
    setGuess(given);
  };
  const next = () => {
    const ok = marks.piece && marks.composer;
    setResults((r) => [...r, { p, ok }]);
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

  if (over) return <Summary results={results} />;
  if (!guess) return <Ask key={i} piece={p} place={i + 1} of={deck.length} onOpen={open} onStop={quit} />;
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
        <button className="main" onClick={next}>
          {i + 1 < deck.length ? 'Next' : 'Finish'}
        </button>
      </div>
    </Answer>
  );
}

interface AskProps {
  piece: Piece;
  place: number;
  of: number;
  onOpen: (guess: Guess) => void;
  onStop: () => void;
}

function Ask({ piece, place, of, onOpen, onStop }: AskProps) {
  const [era, setEra] = useState('');
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // On a phone this would bring up the keyboard over the stage.
    if (window.innerWidth > 900) first.current?.focus({ preventScroll: true });
  }, []);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    onOpen({ piece: String(form.get('piece')), composer: String(form.get('composer')), era });
  };
  return (
    <>
      <form id="guess" className="stack" onSubmit={submit}>
        <label>
          Piece
          <input ref={first} name="piece" autoComplete="off" />
        </label>
        <label>
          Composer
          <input name="composer" autoComplete="off" />
        </label>
        {piece.era && (
          <div className="row" role="group" aria-label="Era">
            {ERAS.map((e) => (
              <button key={e} type="button" aria-pressed={era === e} onClick={() => setEra(e)}>
                {e.replace(' on', '')}
              </button>
            ))}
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

function Summary({ results }: { results: { p: Piece; ok: boolean }[] }) {
  return (
    <>
      <div className="short">
        {results.map(({ p, ok }) => (
          <div key={p.id} className="piece">
            <span className="what" style={{ fontSize: 18 }}>
              <a href={listenHref(p.id)}>{p.title}</a>
            </span>
            <span className={ok ? 'soft' : 'err'}>{ok ? '✓' : '✗'}</span>
          </div>
        ))}
      </div>
      <div className="stack" style={{ gap: 30 }}>
        <Count n={results.filter((r) => r.ok).length} of={results.length} />
        <div className="row">
          <a className="pill main" href="#home">
            Done
          </a>
        </div>
      </div>
    </>
  );
}
