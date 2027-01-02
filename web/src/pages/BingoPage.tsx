import { useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Answer } from '../components/Answer';
import { NoMusic } from '../components/NoMusic';
import { Setup, Title } from '../components/Setup';
import type { PageProps } from '../hooks/useLibrary';
import { useScrollTop } from '../hooks/useScrollTop';
import { ASKS, answerTo, nextAsk } from '../lib/bingo';
import { pool, ready } from '../lib/book';
import { browserState } from '../lib/browser';
import { play, usePreload, useStage, useSwap } from '../lib/player';
import type { Piece } from '../lib/types';

/** The title is already the heading, so it isn't said twice. */
const PIECE = ASKS.indexOf('Piece');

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
          Scan the QR code and choose an easy, medium or hard card.
          <br />
          Each piece asks one question. Get it right and mark off one square for it.
          <br />
          If it isn’t on your card, or those squares are full, sit that one out. First to five in a row wins.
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

interface Call {
  n: number;
  piece: Piece;
  ask: number;
  deck: Piece[];
  bag: number[];
}

/** One piece and one question after another for as long as they like, shuffled again when the pieces run out. */
function Calls({ start, book }: PageProps & { start: Piece[] }) {
  const call = (n: number, from: Piece[], questions: number[]): Call => {
    const again = from.length ? from : pool(book, browserState());
    const [piece, ...deck] = again.length ? again : start;
    return { n, piece: piece!, deck, ...nextAsk(questions, piece!) };
  };
  const [{ n, piece: p, ask, deck, bag }, setCall] = useState(() => call(1, start, []));
  const [open, setOpen] = useState(false);
  useStage('', open ? 'open' : 'shut');
  useEffect(() => void play(p, 'random'), [p, n]);
  usePreload(deck[0]);
  useScrollTop(n, open);
  useSwap(!open && start.length > 1 ? () => setCall(call(n, deck, [ask, ...bag])) : null);
  const next = () => {
    setCall(call(n + 1, deck, bag));
    setOpen(false);
  };
  if (open) {
    const answer = ask === PIECE ? '' : answerTo(ask, p);
    return (
      <Answer piece={p} book={book} top={<p className="err">{answer ? `${ASKS[ask]}: ${answer}` : ASKS[ask]}</p>}>
        <button className="main" style={{ alignSelf: 'flex-start' }} onClick={next}>
          Next
        </button>
      </Answer>
    );
  }
  return (
    <>
      <p className="soft">{n}</p>
      <div className="stack" style={{ gap: 30 }}>
        <Title>{ASKS[ask]}</Title>
        <button className="main" onClick={() => setOpen(true)}>
          Open
        </button>
      </div>
    </>
  );
}
