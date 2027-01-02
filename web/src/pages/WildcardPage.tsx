import { useState } from 'react';
import { Round } from '../components/Round';
import { Setup, Title } from '../components/Setup';
import type { PageProps } from '../hooks/useLibrary';
import { fresh, pool, ready } from '../lib/book';
import { browserState } from '../lib/browser';
import { useStage } from '../lib/player';
import type { Piece } from '../lib/types';

export function WildcardPage({ book }: PageProps) {
  const [deck, setDeck] = useState<Piece[] | null>(null);
  const [error, setError] = useState('');
  const pieces = ready(book.unseen);
  if (deck) return <Round mode="wildcard" deck={deck} book={book} />;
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
      how="The weekly test, with pieces from everyone’s lists."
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
        <p>Add pieces that aren’t on your plan. Names stay hidden until you hear them.</p>
        <a className="pill main" href="#add">
          Add
        </a>
      </div>
    </>
  );
}
