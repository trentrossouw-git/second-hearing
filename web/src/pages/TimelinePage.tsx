import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { NoMusic } from '../components/NoMusic';
import { Setup } from '../components/Setup';
import { PlayButton } from '../components/Stage';
import type { PageProps } from '../hooks/useLibrary';
import { pool, ready, tempoOf } from '../lib/book';
import { applaud, hush } from '../lib/applause';
import { browserState, markHeard } from '../lib/browser';
import { lightFor } from '../lib/light';
import { orchestra, type Player } from '../lib/orchestra';
import { play, skipAhead, stop, usePreload, useStage, useSwap } from '../lib/player';
import { listenHref } from '../lib/router';
import { getOrchestra } from '../lib/stageOrchestra';
import { shuffle, yearOf } from '../lib/text';
import { deal, nearestGap } from '../lib/timeline';
import type { Piece } from '../lib/types';

/** Most players a game can have, since each needs at least one turn. */
const MAX_PLAYERS = 8;

interface Game {
  players: string[];
  deck: Piece[];
  /** More to play, if one won't. */
  spare: Piece[];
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
    flushSync(() => setGame({ players, deck: dealt.deck, spare: dealt.spare, band, first: dealt.first }));
    o.clear();
    o.seat(leader!, dealt.first.year, dealt.first.title);
  };
  return (
    <Setup
      name="Timeline"
      how="Listen, then drag the conductor to where the piece belongs. Earliest on the left. Tap a player to hear their piece again."
      players={['Me']}
      lists={book.listNames}
      error={error}
      clearError={() => setError('')}
      onStart={start}
    />
  );
}

function Play({ players, deck: dealt, spare: spares, band, first, onAgain }: Game & { onAgain: () => void }) {
  const [deck, setDeck] = useState(dealt);
  const [spare, setSpare] = useState(spares);
  /** An earlier piece being played again. */
  const [replay, setReplay] = useState<Piece | null>(null);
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
      getOrchestra().ontap = null;
      hush();
    };
  }, []);

  /** Plays someone's piece, or the new one for -1. */
  const hear = (place: number) => {
    const o = getOrchestra();
    const piece = place < 0 ? p : line.current[place];
    if (!piece) return;
    hush();
    setReplay(piece === p ? null : piece);
    o.hear(place);
    o.bpm = tempoOf(piece);
    o.mood(place < 0 ? null : lightFor(piece.era));
    void play(piece, 'random');
  };
  useEffect(() => {
    getOrchestra().ontap = hear;
  });
  const swap = () => {
    const [other, ...rest] = spare;
    if (!p || !other) return;
    setSpare(rest);
    setDeck(deck.map((q, i) => (i === turn ? other : q)));
    getOrchestra().bpm = tempoOf(other);
    void play(other, 'random');
  };
  usePreload(deck[turn + 1]);
  useSwap(p && step === 'placing' && !replay && spare.length ? swap : null);
  useEffect(() => {
    if (!p) {
      stop();
      if (scores.reduce((a, b) => a + b, 0) === deck.length) {
        getOrchestra().bow();
        applaud();
      }
      return;
    }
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
    // Once a turn. Scores and the deck only matter when there are no turns left.
  }, [turn, band]);

  const lockIn = async () => {
    const o = getOrchestra();
    if (!p || o.locked || o.gap === null) return;
    o.locked = true;
    setStep('moving');
    if (replay) {
      setReplay(null);
      o.hear(-1);
      o.mood(null);
      o.bpm = tempoOf(p);
      void play(p, 'random');
    }
    const to = nearestGap(p, line.current, o.gap);
    const right = to === o.gap;
    if (!right) {
      await o.walkTo(to);
      if (!here.current) return;
    }
    line.current.splice(to, 0, p);
    o.settle(p.year, p.title, !right);
    o.mood(lightFor(p.era));
    if (right) setScores((all) => all.map((s, i) => (i === who ? s + 1 : s)));
    if (p.unseen) markHeard(p.id);
    setStep('placed');
  };
  const next = () => {
    setReplay(null);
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
          {replay && <PlayButton />}
        </div>
        <p>
          <b>{solo ? `${scores[0]}/${deck.length}` : players.filter((_, i) => scores[i] === best).join(' and ')}</b>
          {tally()}
          {replay && (
            <span>
              {replay.title}, {replay.composer}
            </span>
          )}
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
          <a href={listenHref((replay ?? p).id)} target="_blank">
            {(replay ?? p).title}
          </a>
          , {(replay ?? p).composer}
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
