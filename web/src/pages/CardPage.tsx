import { LEVELS, askLabel, dealCard } from '../lib/bingo';
import { update, useBrowserState } from '../lib/browser';
import { useStage } from '../lib/player';

const FIVE = [0, 1, 2, 3, 4];
const LINES = [
  ...FIVE.map((r) => FIVE.map((c) => r * 5 + c)),
  ...FIVE.map((c) => FIVE.map((r) => r * 5 + c)),
  FIVE.map((i) => i * 6),
  FIVE.map((i) => 4 + i * 4),
];

/** Cards from before there were levels are the same as medium ones. */
const MEDIUM = 1;

/** A bingo card, for a player's own phone. Needs nothing from the API. */
export function CardPage() {
  useStage('wide', 'ajar');
  const { card } = useBrowserState();
  const level = card?.level ?? MEDIUM;
  const deal = (to: number) => update(() => ({ card: { c: dealCard(to), on: [], level: to } }));
  const mark = (i: number) =>
    update((s) => {
      if (!s.card) return {};
      const { on } = s.card;
      return { card: { ...s.card, on: on.includes(i) ? on.filter((x) => x !== i) : [...on, i] } };
    });
  return (
    <>
      <h1>{card && LINES.some((line) => line.every((i) => card.on.includes(i))) ? 'Bingo' : 'Card'}</h1>
      {card && (
        <div className="grid gap">
          {card.c.map((c, i) => (
            <button key={i} className={`c${c}`} aria-pressed={card.on.includes(i)} onClick={() => mark(i)}>
              {askLabel(c, level)}
            </button>
          ))}
        </div>
      )}
      <p className="soft gap" style={{ marginBottom: 8 }}>
        {card ? 'New card' : 'Choose one'}
      </p>
      <div className="row" role="group" aria-label="New card">
        {LEVELS.map(({ name }, i) => (
          <button key={name} aria-pressed={!!card && i === level} onClick={() => deal(i)}>
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
