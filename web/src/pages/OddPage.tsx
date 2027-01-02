import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { NoMusic } from '../components/NoMusic';
import { Pick, Setup, usePick } from '../components/Setup';
import { PlayButton } from '../components/Stage';
import type { PageProps } from '../hooks/useLibrary';
import { applaud, hush } from '../lib/applause';
import { pool, ready, tempoOf } from '../lib/book';
import { browserState, markHeard } from '../lib/browser';
import { lightFor } from '../lib/light';
import { mostOdd, oddOnes, type Puzzle } from '../lib/odd';
import { orchestra } from '../lib/orchestra';
import { pause, play, skipAhead, usePreload, useStage, useSwap } from '../lib/player';
import { listenHref } from '../lib/router';
import { getOrchestra } from '../lib/stageOrchestra';
import { shuffle } from '../lib/text';

const numbers = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => [from + i, String(from + i)] as [number, string]);
const WORDS = ['', 'One', 'Two', 'Three'];

export function OddPage({ book }: PageProps) {
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [error, setError] = useState('');
  const [count, setCount] = usePick('oddPieces', 5);
  const [wanted, setOdd] = usePick('oddOnes', 1);
  const odd = Math.min(wanted, mostOdd(count));
  if (ready(book.all).length < 4) return <NoMusic />;
  if (puzzle) return <Play puzzle={puzzle} onAgain={() => setPuzzle(null)} />;

  const start = () => {
    const made = oddOnes(pool(book, browserState()), count, odd);
    if (!made) return setError('Not enough in common. Pick more lists or fewer pieces.');
    const o = getOrchestra();
    // The stage has to be showing before anyone can be placed on it.
    flushSync(() => setPuzzle(made));
    o.clear();
    o.gather(shuffle(orchestra.players).slice(0, made.pieces.length));
  };
  return (
    <Setup
      name="Odd one out"
      how="Tap each player to hear their piece, and find the ones that don’t belong."
      options={
        <>
          <Pick
            label="Pieces"
            options={numbers(4, 10)}
            value={count}
            onPick={(n) => {
              setError('');
              setCount(n);
            }}
          />
          <Pick label="Odd ones" options={numbers(1, mostOdd(count))} value={odd} onPick={setOdd} />
        </>
      }
      lists={book.listNames}
      error={error}
      clearError={() => setError('')}
      onStart={start}
    />
  );
}

function Play({ puzzle, onAgain }: { puzzle: Puzzle; onAgain: () => void }) {
  const [pieces, setPieces] = useState(puzzle.pieces);
  const [odd, setOdd] = useState(puzzle.odd);
  const [spare, setSpare] = useState(puzzle.spare);
  const [at, setAt] = useState(0);
  const [marked, setMarked] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const started = useRef(false);
  const [heard, setHeard] = useState<number[]>([]);
  const p = pieces[at]!;
  const isOdd = (q: { id: string }) => odd.includes(q.id);
  const found = marked.filter((i) => isOdd(pieces[i]!)).length;

  useStage('show', 'house');
  const hear = (place: number, piece = pieces[place]!) => {
    const o = getOrchestra();
    setAt(place);
    setHeard((h) => (h.includes(place) ? h : [...h, place]));
    hush();
    o.bpm = tempoOf(piece);
    if (done) o.mood(lightFor(piece.era));
    void play(piece, 'random');
  };
  useEffect(() => {
    getOrchestra().ontap = hear;
  });
  useEffect(() => {
    // After the stage has been cleared for a new game.
    const timer = setTimeout(() => {
      if (started.current) return;
      started.current = true;
      hear(0);
    });
    return () => {
      clearTimeout(timer);
      getOrchestra().ontap = null;
      hush();
    };
  }, []);

  const group = isOdd(p) ? 'odd' : 'same';
  const swap = () => {
    const [other, ...rest] = spare[group];
    if (!other) return;
    setSpare({ ...spare, [group]: rest });
    setPieces(pieces.map((q, i) => (i === at ? other : q)));
    if (group === 'odd') setOdd(odd.map((id) => (id === p.id ? other.id : id)));
    hear(at, other);
  };
  // Most people go along the row.
  usePreload(pieces.find((_, i) => i > at && !heard.includes(i)) ?? pieces.find((_, i) => !heard.includes(i)));
  useSwap(!done && spare[group].length ? swap : null);

  const mark = () => {
    const on = marked.includes(at);
    setMarked(on ? marked.filter((i) => i !== at) : [...marked, at]);
    getOrchestra().label(at, on ? '' : 'Odd');
  };
  const lockIn = () => {
    const o = getOrchestra();
    pieces.forEach((q, i) => {
      o.label(i, q.composer, q.title, marked.includes(i) !== isOdd(q));
      if (q.unseen) markHeard(q.id);
    });
    o.shine(pieces.flatMap((q, i) => (isOdd(q) ? [i] : [])));
    o.mood(lightFor(p.era));
    setDone(true);
    if (found === odd.length) {
      pause();
      o.bow();
      applaud();
    }
  };

  if (done) {
    const rest = puzzle.kind === 'composer' ? `by ${puzzle.shared}` : puzzle.shared.replace(' on', '');
    return (
      <>
        <div className="row">
          <button className="main" onClick={onAgain}>
            Again
          </button>
          <PlayButton />
        </div>
        <p>
          <b>
            {found}/{odd.length}
          </b>
          <span>The rest are {rest}.</span>
          <span className="soft">
            <a href={listenHref(p.id)} target="_blank">
              {p.title}
            </a>
            , {p.composer}
          </span>
        </p>
      </>
    );
  }
  const on = marked.includes(at);
  return (
    <>
      <div className="row">
        <button className="main" disabled={marked.length !== odd.length} onClick={lockIn}>
          Lock in
        </button>
        <button aria-pressed={on} disabled={!on && marked.length === odd.length} onClick={mark}>
          Odd
        </button>
        <PlayButton />
        <button onClick={skipAhead}>Skip ahead</button>
      </div>
      <p>
        {WORDS[odd.length]} {odd.length === 1 ? 'isn’t' : 'aren’t'} {puzzle.kind === 'composer' ? 'by the same composer' : 'from the same era'} as the rest.
      </p>
    </>
  );
}
