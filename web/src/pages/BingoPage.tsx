import { useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Answer } from '../components/Answer';
import { NoMusic } from '../components/NoMusic';
import { Setup } from '../components/Setup';
import type { PageProps } from '../hooks/useLibrary';
import { useScrollTop } from '../hooks/useScrollTop';
import { pool, ready } from '../lib/book';
import { browserState } from '../lib/browser';
import { play, useStage } from '../lib/player';
import type { Piece } from '../lib/types';

export function BingoPage({ book }: PageProps) {
  const [deck, setDeck] = useState<Piece[] | null>(null);
  const [error, setError] = useState('');
  if (!ready(book.all).length) return <NoMusic />;
  if (deck) return <Calls start={deck} book={book} />;
  const start = () => {
    const drawn = pool(book, browserState());
    if (drawn.length) setDeck(drawn);
    else setError('Pick a list.');
  };
  return (
    <Setup
      name="Bingo"
      how={
        <>
          Scan the QR code to create a bingo card.
          <br />
          If you correctly identify a square, you get to mark it off.
          <br />
          You can only mark off one square per piece, and first to five in a row wins!
        </>
      }
      lists={book.listNames}
      error={error}
      clearError={() => setError('')}
      onStart={start}
    >
      <CardLink />
    </Setup>
  );
}

function CardLink() {
  const url = `${window.location.href.split('#')[0]}#card`;
  const svg = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    return { __html: qr.createSvgTag({ cellSize: 4, margin: 0 }) };
  }, [url]);
  return (
    <>
      <div id="qr" dangerouslySetInnerHTML={svg} />
      <a className="soft" style={{ overflowWrap: 'anywhere' }} href="#card" target="_blank">
        {url}
      </a>
    </>
  );
}

/** One piece after another for as long as they like, shuffled again when they run out. */
function Calls({ start, book }: PageProps & { start: Piece[] }) {
  const [deck, setDeck] = useState(start);
  const [n, setN] = useState(1);
  const [open, setOpen] = useState(false);
  const p = deck[0]!;
  useStage('', open ? 'open' : 'shut');
  useEffect(() => void play(p, 'random'), [p, n]);
  useScrollTop(n, open);
  const next = () => {
    const rest = deck.slice(1);
    const again = rest.length ? rest : pool(book, browserState());
    setDeck(again.length ? again : start);
    setN(n + 1);
    setOpen(false);
  };
  if (open) {
    return (
      <Answer piece={p} book={book}>
        <button className="main" style={{ alignSelf: 'flex-start' }} onClick={next}>
          Next
        </button>
      </Answer>
    );
  }
  return (
    <>
      <div />
      <div className="stack" style={{ gap: 30 }}>
        <h1 className="huge">{n}</h1>
        <button className="main" onClick={() => setOpen(true)}>
          Open
        </button>
      </div>
    </>
  );
}
