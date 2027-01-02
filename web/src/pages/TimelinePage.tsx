import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { NoMusic } from '../components/NoMusic';
import { Setup } from '../components/Setup';
import { PlayButton } from '../components/Stage';
import type { PageProps } from '../hooks/useLibrary';
import { pool, ready, tempoOf } from '../lib/book';
import { browserState, markHeard } from '../lib/browser';
import { orchestra, type Player } from '../lib/orchestra';
import { play, skipAhead, stop, useStage } from '../lib/player';
import { listenHref } from '../lib/router';
import { getOrchestra } from '../lib/stageOrchestra';
import { shuffle, yearOf } from '../lib/text';
import { deal, nearestGap } from '../lib/timeline';
import type { Piece } from '../lib/types';

/** Most players a game can have, since each needs at least one turn. */
const MAX_PLAYERS = 7;

interface Game {
  players: string[];
  deck: Piece[];
  /** Musicians still to walk on, one for each piece. */
  band: Player[];
  /** The piece already in place. */
  first: Piece;
}

export function TimelinePage({ book }: PageProps) {
  const [game, setGame] = useState<Game | null>(null);
  const [error, setError] = useState('');
  if (ready(book.all).filter((p) => yearOf(p.year)).length < 2) return <NoMusic />;
  if (game) return <Play {...game} onAgain={() => setGame(null)} />;

  const start = (names: string[]) => {
    const players = names.slice(0, MAX_PLAYERS);
    const dealt = deal(pool(book, browserState()), players.length);
    if (!dealt) return setError(`Needs ${players.length + 1} pieces with years. Pick more lists.`);
    const [leader, ...band] = shuffle(orchestra.players);
    const o = getOrchestra();
    // The stage has to be showing before anyone can be placed on it.
    flushSync(() => setGame({ players, deck: dealt.deck, band, first: dealt.first }));
    o.clear();
    o.seat(leader!, dealt.first.year, dealt.first.title);
  };
  return (
    <Setup
      name="Timeline"
      how="Listen, then drag the conductor to where the piece belongs. Earliest on the left."
      players={['Me']}
      lists={book.listNames}
      error={error}
      clearError={() => setError('')}
      onStart={start}
    />
  );
}

function Play({ players, deck, band, first, onAgain }: Game & { onAgain: () => void }) {
  const [turn, setTurn] = useState(0);
  const [scores, setScores] = useState(() => players.map(() => 0));
  const [step, setStep] = useState<'placing' | 'moving' | 'placed'>('placing');
  const line = useRef([first]);
  const entered = useRef(-1);
  const here = useRef(true);
  const p = deck[turn];
  const solo = players.length === 1;
  const who = turn % players.length;

  useStage('show', 'house');
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  useEffect(() => {
    if (!p) return stop();
    const timer = setTimeout(() => {
      // After the stage has been cleared for a new game, and once for each piece.
      if (entered.current === turn) return;
      entered.current = turn;
      const o = getOrchestra();
      o.bpm = tempoOf(p);
      o.enter(band[turn]!);
      void play(p, 'random');
    });
    return () => clearTimeout(timer);
  }, [p, turn, band]);

  const lockIn = async () => {
    const o = getOrchestra();
    if (!p || o.locked || o.gap === null) return;
    o.locked = true;
    setStep('moving');
    const to = nearestGap(p, line.current, o.gap);
    const right = to === o.gap;
    if (!right) {
      await o.walkTo(to);
      if (!here.current) return;
    }
    line.current.splice(to, 0, p);
    o.settle(p.year, p.title, !right);
    if (right) setScores((all) => all.map((s, i) => (i === who ? s + 1 : s)));
    if (p.unseen) markHeard(p.id);
    setStep('placed');
  };
  const next = () => {
    setTurn(turn + 1);
    setStep('placing');
  };

  // The name in bold is whose turn it is.
  const tally = (up?: number) =>
    !solo &&
    players.map((name, i) => (
      <span key={i} className="soft">
        {i === up ? <b>{name}</b> : name} {scores[i]}
      </span>
    ));

  if (!p) {
    const best = Math.max(...scores);
    return (
      <>
        <div className="row">
          <button className="main" onClick={onAgain}>
            Again
          </button>
        </div>
        <p>
          <b>{solo ? `${scores[0]}/${deck.length}` : players.filter((_, i) => scores[i] === best).join(' and ')}</b>
          {tally()}
        </p>
      </>
    );
  }
  if (step === 'placed') {
    return (
      <>
        <div className="row">
          <button className="main" onClick={next}>
            {turn + 1 < deck.length ? 'Next' : 'Finish'}
          </button>
          <PlayButton />
        </div>
        <p>
          <a href={listenHref(p.id)} target="_blank">
            {p.title}
          </a>
          , {p.composer}
          {tally()}
        </p>
      </>
    );
  }
  return (
    <>
      <div className="row">
        <button className="main" disabled={step === 'moving'} onClick={() => void lockIn()}>
          Lock in
        </button>
        <PlayButton />
        <button onClick={skipAhead}>Skip ahead</button>
      </div>
      <p>{solo ? <b>{`${turn + 1}/${deck.length}`}</b> : tally(who)}</p>
    </>
  );
}
