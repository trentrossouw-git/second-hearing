import { useLayoutEffect } from 'react';
import { Stage } from './components/Stage';
import { useBook } from './hooks/useLibrary';
import { useIsEditor } from './lib/editKey';
import { reset, usePlayer, useStage } from './lib/player';
import { useRoute, type Page } from './lib/router';
import { AddPage } from './pages/AddPage';
import { BingoPage } from './pages/BingoPage';
import { BuzzerPage } from './pages/BuzzerPage';
import { CardPage } from './pages/CardPage';
import { GamesPage } from './pages/GamesPage';
import { HomePage } from './pages/HomePage';
import { ListenPage } from './pages/ListenPage';
import { OddPage } from './pages/OddPage';
import { PiecesPage } from './pages/PiecesPage';
import { ListTestPage, TestPage } from './pages/TestPage';
import { TimelinePage } from './pages/TimelinePage';
import { TodayPage } from './pages/TodayPage';
import { WildcardPage } from './pages/WildcardPage';

const TABS = [
  ['pieces', 'Pieces'],
  ['games', 'Games'],
  ['add', 'Add'],
] as const;
const GAMES: Page[] = ['games', 'timeline', 'buzzer', 'bingo', 'wildcard', 'odd'];

export default function App() {
  const route = useRoute();
  const layout = usePlayer((s) => s.layout);
  const { book, error, retry } = useBook();
  const { page, param } = route;
  // Only for someone who can add. Pieces has the way in for everyone else.
  const editor = useIsEditor();
  const tabs = TABS.filter(([id]) => id !== 'add' || editor);

  // Before the next page's own effects, which may start something playing.
  useLayoutEffect(() => {
    reset();
    window.scrollTo(0, 0);
  }, [route]);

  const tab = GAMES.includes(page) ? 'games' : page;
  const key = `${page}-${param}`;
  return (
    <>
      <header>
        <a className="name" href="#home">
          Second Hearing
        </a>
        <nav>
          {tabs.map(([id, label]) => (
            <a key={id} href={`#${id}`} className={tab === id ? 'on' : undefined}>
              {label}
            </a>
          ))}
        </nav>
      </header>
      <div id="page" className={layout}>
        <main id="view">
          {page === 'card' && <CardPage />}
          {page !== 'card' && !book && <NoLists error={error} retry={retry} />}
          {book && (
            <>
              {page === 'home' && <HomePage book={book} />}
              {page === 'today' && <TodayPage book={book} />}
              {page === 'pieces' && <PiecesPage book={book} />}
              {page === 'listen' && <ListenPage key={key} id={param} book={book} />}
              {page === 'add' && <AddPage book={book} />}
              {page === 'test' && <TestPage key={key} week={Number(param)} book={book} />}
              {page === 'list' && <ListTestPage key={key} name={param} book={book} />}
              {page === 'games' && <GamesPage />}
              {page === 'wildcard' && <WildcardPage book={book} />}
              {page === 'timeline' && <TimelinePage book={book} />}
              {page === 'buzzer' && <BuzzerPage book={book} />}
              {page === 'odd' && <OddPage book={book} />}
              {page === 'bingo' && <BingoPage book={book} />}
            </>
          )}
        </main>
        <Stage book={book} />
      </div>
    </>
  );
}

/** Only on a first visit. After that the last lists are kept. */
function NoLists({ error, retry }: { error: Error | null; retry: () => void }) {
  useStage('', 'ajar');
  if (!error) return <p role="status">Loading...</p>;
  return (
    <>
      <h1 className="huge">
        No
        <br />
        lists
      </h1>
      <div className="stack">
        <p>{error.message}</p>
        <button className="main" onClick={retry}>
          Try again
        </button>
      </div>
    </>
  );
}
