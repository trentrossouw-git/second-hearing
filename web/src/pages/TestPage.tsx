import { useEffect, useState } from 'react';
import { NoMusic } from '../components/NoMusic';
import { Round } from '../components/Round';
import type { PageProps } from '../hooks/useLibrary';
import { fresh, older, ready, type Book } from '../lib/book';
import { browserState } from '../lib/browser';
import { shuffle } from '../lib/text';
import { weekNow } from '../lib/weeks';

/** That week's pieces, then up to ten from the weeks before it. */
function weekDeck(book: Book, wanted: number) {
  const pieces = ready(book.planned);
  const weeks = pieces.map((p) => p.week ?? 0);
  const now = Math.max(1, weekNow());
  const week = weeks.includes(wanted) ? wanted : Math.max(0, ...weeks.filter((w) => w <= now)) || Math.min(...weeks);
  return [
    ...shuffle(pieces.filter((p) => p.week === week)),
    ...older(browserState(), pieces.filter((p) => (p.week ?? 0) < week), 10),
  ]; // prettier-ignore
}

export function TestPage({ week, book }: PageProps & { week: number }) {
  const [deck] = useState(() => weekDeck(book, week));
  const spare = () => shuffle(ready(book.planned).filter((p) => !deck.includes(p)));
  return deck.length ? <Round mode="test" deck={deck} spare={spare()} book={book} /> : <NoMusic />;
}

/** Ten from one list, the least heard first. */
export function ListTestPage({ name, book }: PageProps & { name: string }) {
  const [all] = useState(() => {
    const s = browserState();
    return shuffle(ready(book.all).filter((p) => p.lists.includes(name)))
      .sort((a, b) => fresh(s, a.id) - fresh(s, b.id));
  });
  const deck = all.slice(0, 10);
  useEffect(() => {
    if (!deck.length) window.location.hash = 'pieces';
  }, [deck.length]);
  return deck.length ? <Round mode="test" deck={deck} spare={all.slice(10)} book={book} /> : null;
}
