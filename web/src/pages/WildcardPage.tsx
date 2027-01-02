import { useState } from 'react';
import { Round } from '../components/Round';
import { Pick, Setup, Title, usePick } from '../components/Setup';
import type { PageProps } from '../hooks/useLibrary';
import { fresh, pool, ready } from '../lib/book';
import { browserState } from '../lib/browser';
import { useStage } from '../lib/player';
import type { Piece } from '../lib/types';

export function WildcardPage({ book }: PageProps) {
  const [deck, setDeck] = useState<Piece[] | null>(null);
  const [error, setError] = useState('');
  const [count, setCount] = usePick('wildcard', 10);
  const pieces = ready(book.unseen);
  if (deck) return <Round mode="wildcard" deck={deck.slice(0, count)} spare={deck.slice(count)} book={book} />;
  if (!pieces.length) return <NoWildcards />;
  const start = () => {
    const s = browserState();
    const drawn = pool(book, s, (p) => !!p.unseen).sort((a, b) => fresh(s, a.id) - fresh(s, b.id));
    if (drawn.length) setDeck(drawn);
    else setError('Pick a list.');
  };
  return (
    <Setup
      name="Wildcard"
      how={
        <>
          The weekly test, with pieces from everyone’s lists.
          <br />
          Two points for the piece, two for the composer and one for the era. Each hint costs one.
        </>
      }
      options={
        <Pick
          label="Pieces"
          options={[
            [5, '5'],
            [10, '10'],
            [20, '20'],
            [999, 'All'],
          ]}
          value={count}
          onPick={setCount}
        />
      }
      lists={book.listNames.filter((n) => n !== 'Plan' && pieces.some((p) => p.lists.includes(n)))}
      error={error}
      clearError={() => setError('')}
      onStart={start}
    />
  );
}

function NoWildcards() {
  useStage('', 'ajar');
  return (
    <>
      <Title>Wildcard</Title>
      <div className="stack">
        <p>Add pieces that aren’t on your plan.</p>
        <a className="pill main" href="#add">
          Add
        </a>
      </div>
    </>
  );
}
