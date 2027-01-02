import { useEffect } from 'react';
import { update, useBrowserState } from '../lib/browser';
import { useStage } from '../lib/player';
import { shuffle } from '../lib/text';

const ASKS = ['Composer', 'Era', 'Piece', 'Year within 20', 'Lead instrument'];
const FIVE = [0, 1, 2, 3, 4];
const LINES = [
  ...FIVE.map((r) => FIVE.map((c) => r * 5 + c)),
  ...FIVE.map((c) => FIVE.map((r) => r * 5 + c)),
  FIVE.map((i) => i * 6),
  FIVE.map((i) => 4 + i * 4),
];

/** A bingo card, for a player's own phone. Needs nothing from the API. */
export function CardPage() {
  useStage('wide', 'ajar');
  const { card } = useBrowserState();
  const deal = () => update(() => ({ card: { c: shuffle([...Array(25).keys()].map((i) => i % 5)), on: [] } }));
  useEffect(() => {
    if (!card) deal();
  }, [card]);
  if (!card) return null;
  const mark = (i: number) =>
    update(() => ({ card: { ...card, on: card.on.includes(i) ? card.on.filter((x) => x !== i) : [...card.on, i] } }));
  return (
    <>
      <h1>{LINES.some((line) => line.every((i) => card.on.includes(i))) ? 'Bingo' : 'Card'}</h1>
      <div className="grid gap">
        {card.c.map((c, i) => (
          <button key={i} className={`c${c}`} aria-pressed={card.on.includes(i)} onClick={() => mark(i)}>
            {ASKS[c]}
          </button>
        ))}
      </div>
      <button className="gap" onClick={deal}>
        New card
      </button>
    </>
  );
}
