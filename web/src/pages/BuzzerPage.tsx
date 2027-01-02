import { useCallback, useEffect, useState } from 'react';
import { Answer } from '../components/Answer';
import { NoMusic } from '../components/NoMusic';
import { Setup } from '../components/Setup';
import type { PageProps } from '../hooks/useLibrary';
import { useScrollTop } from '../hooks/useScrollTop';
import { pool, ready } from '../lib/book';
import { browserState } from '../lib/browser';
import { pause, play, resume, stop, usePreload, useStage, useSwap } from '../lib/player';
import type { Piece } from '../lib/types';

/** One for each player, spread out so eight people can share a keyboard. */
const KEYS = ['q', 'p', 'z', 'm', 'r', 'u', 'c', 'n'];
const POINTS = ['Composer', 'Piece', 'Era'];

interface Game {
  deck: Piece[];
  players: string[];
}

export function BuzzerPage({ book }: PageProps) {
  const [game, setGame] = useState<Game | null>(null);
  const [error, setError] = useState('');
  if (!ready(book.all).length) return <NoMusic />;
  if (game) return <Play {...game} book={book} onAgain={() => setGame(null)} />;
  const start = (players: string[]) => {
    const deck = pool(book, browserState());
    if (deck.length) setGame({ deck, players });
    else setError('Pick a list.');
  };
  return (
    <Setup
      name="Buzzer"
      how="Buzz, answer out loud, then open."
      players={['Player 1', 'Player 2']}
      lists={book.listNames}
      error={error}
      clearError={() => setError('')}
      onStart={start}
    />
  );
}

function Play({ deck: start, players, book, onAgain }: Game & PageProps & { onAgain: () => void }) {
  const [deck, setDeck] = useState(start);
  const [i, setI] = useState(0);
  const [scores, setScores] = useState(() => players.map(() => 0));
  /** Who buzzed, and who has already been wrong. */
  const [buzzed, setBuzzed] = useState<number | null>(null);
  const [out, setOut] = useState<number[]>([]);
  const [open, setOpen] = useState(false);
  const [given, setGiven] = useState<string[]>([]);
  const p = deck[i];

  useStage('', !p ? 'ajar' : open ? 'open' : 'shut');
  useEffect(() => {
    if (p) void play(p, 'random');
    else stop();
  }, [p]);
  useScrollTop(i, open);
  usePreload(deck[i + 1]);
  useSwap(
    p && !open && i + 1 < deck.length
      ? () => {
          setDeck(deck.filter((_, n) => n !== i));
          setBuzzed(null);
          setOut([]);
        }
      : null,
  );

  const buzz = useCallback(
    (who: number) => {
      if (open || buzzed !== null || out.includes(who) || who >= players.length) return;
      setBuzzed(who);
      pause();
    },
    [open, buzzed, out, players.length],
  );
  useEffect(() => {
    if (!p) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || /INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return;
      const who = KEYS.indexOf(e.key.toLowerCase());
      if (who >= 0) buzz(who);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [p, buzz]);

  const reveal = () => {
    setOpen(true);
    resume();
  };
  const wrong = () => {
    const all = [...out, buzzed!];
    setOut(all);
    setBuzzed(null);
    if (all.length < players.length) resume();
    else reveal();
  };
  const award = (point: string) => {
    const has = given.includes(point);
    setGiven(has ? given.filter((g) => g !== point) : [...given, point]);
    setScores(scores.map((s, who) => (who === buzzed ? s + (has ? -1 : 1) : s)));
  };
  const goTo = (n: number) => {
    setI(n);
    setBuzzed(null);
    setOut([]);
    setOpen(false);
    setGiven([]);
  };

  if (!p) {
    const ranked = players.map((name, who) => ({ name, who, score: scores[who]! })).sort((a, b) => b.score - a.score);
    return (
      <>
        <div className="short">
          {ranked.map(({ name, who, score }) => (
            <div key={who} className="piece">
              <span className="what">{name}</span>
              <span className="what">{score}</span>
            </div>
          ))}
        </div>
        <button className="main" style={{ alignSelf: 'flex-start' }} onClick={onAgain}>
          Again
        </button>
      </>
    );
  }
  if (open) {
    return (
      <Answer piece={p} book={book}>
        <div className="stack">
          {buzzed !== null && (
            <>
              <p>{players[buzzed]} got</p>
              <div className="row marks">
                {POINTS.map((point) => (
                  <button key={point} aria-pressed={given.includes(point)} onClick={() => award(point)}>
                    {point}
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="row">
            <button className="main" onClick={() => goTo(i + 1)}>
              Next
            </button>
            <button className="text" style={{ padding: '0 14px' }} onClick={() => goTo(deck.length)}>
              Finish
            </button>
          </div>
        </div>
      </Answer>
    );
  }
  return (
    <>
      <div className="pads">
        {players.map((name, who) => (
          <button
            key={who}
            className={buzzed === who ? 'in' : undefined}
            disabled={(buzzed !== null && buzzed !== who) || out.includes(who)}
            onClick={() => buzz(who)}
          >
            {name}
            <small>
              {scores[who]} · {KEYS[who]!.toUpperCase()}
            </small>
          </button>
        ))}
      </div>
      <div className="row">
        {buzzed !== null && <button onClick={wrong}>Wrong</button>}
        <button className="main" onClick={reveal}>
          Open
        </button>
      </div>
    </>
  );
}
