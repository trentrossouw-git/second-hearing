import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Answer } from '../components/Answer';
import { NoMusic } from '../components/NoMusic';
import type { PageProps } from '../hooks/useLibrary';
import { update, useBrowserState } from '../lib/browser';
import { CLIPS, longDay, markGuess, pieceOfDay, shareText, spotOfDay, today, type Mark } from '../lib/daily';
import { play, playClip, samePart, usePlayer, usePreload, useStage, useSwap } from '../lib/player';
import { plain } from '../lib/text';
import type { Piece } from '../lib/types';

const named = (p: Piece) => `${p.composer}, ${p.title}`;
const SAID: Record<Mark, string> = { right: '', composer: 'Right composer', wrong: '', skip: '' };

/** The date, and a new one if the page is still open tomorrow. */
function useToday(): string {
  const [day, setDay] = useState(today);
  useEffect(() => {
    const look = () => setDay(today());
    const timer = setInterval(look, 60_000);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  return day;
}

export function TodayPage({ book }: PageProps) {
  const day = useToday();
  const { daily } = useBrowserState();
  const instead = daily?.day === day ? daily.instead : [];
  const piece = useMemo(() => pieceOfDay(book.all, day, instead), [book, day, instead.join()]);
  if (!piece) return <NoMusic />;
  const tries = daily?.day === day ? daily.tries : [];
  return <Day key={`${day}${piece.id}`} day={day} piece={piece} instead={instead} tries={tries} book={book} />;
}

function Day({ day, piece, instead, tries, book }: PageProps & { day: string; piece: Piece; instead: string[]; tries: string[] }) {
  const marks = tries.map((id) => markGuess(book.byId(id), piece));
  const done = marks.includes('right') || marks.length >= CLIPS.length;
  const seconds = CLIPS[Math.min(marks.length, CLIPS.length - 1)]!;
  const through = spotOfDay(day, piece);
  const playing = usePlayer((s) => s.playing && s.clip);
  const played = useRef(false);
  const [guess, setGuess] = useState<Piece | null>(null);

  useStage('', done ? 'open' : 'shut');
  const other = pieceOfDay(book.all, day, [...instead, piece.id]);
  // Only before a guess: after that it would be a second go.
  useSwap(
    !done && !tries.length && other ? () => update(() => ({ daily: { day, instead: [...instead, piece.id], tries: [] } })) : null,
  );
  const first = useRef(done);
  useEffect(() => {
    if (!done) return;
    // They've just been hearing it, so it carries on from there.
    if (played.current) samePart();
    else if (first.current) void play(piece);
  }, [done]);

  // Ready and waiting before they press Play.
  usePreload(done ? null : piece, through);

  const listen = (length: number) => {
    played.current = true;
    void playClip(piece, through, length);
  };
  const answer = (id: string) => {
    update(() => ({ daily: { day, instead, tries: [...tries, id] } }));
    setGuess(null);
  };

  if (done) {
    const right = marks.includes('right');
    return (
      <Answer
        piece={piece}
        book={book}
        top={
          <div className="row" style={{ gap: 14 }}>
            <Squares marks={marks} />
            <span className={right ? 'soft' : 'err'}>{right ? `${marks.length}/${CLIPS.length}` : 'Not today'}</span>
          </div>
        }
      >
        <div className="row" style={{ gap: 18 }}>
          <Share text={shareText(day, marks, `${location.origin}${location.pathname}`)} />
          <p className="soft">Next one at midnight.</p>
        </div>
      </Answer>
    );
  }
  return (
    <>
      <div className="stack">
        <div>
          <div className="clips" role="img" aria-label={`Try ${marks.length + 1} of ${CLIPS.length}`}>
            {CLIPS.map((length, i) => (
              <i key={length} style={{ flexGrow: 2 + length ** 0.75 }} className={marks[i] ?? (i === marks.length ? 'now' : undefined)}>
                {i === marks.length && playing && <b style={{ animationDuration: `${length}s` }} />}
              </i>
            ))}
          </div>
          <ol className="tries">
            {tries.map((id, i) => {
              const tried = book.byId(id);
              return (
                <li key={i} className={marks[i]}>
                  {tried ? named(tried) : 'Skipped'}
                  {SAID[marks[i]!] && <span>{SAID[marks[i]!]}</span>}
                </li>
              );
            })}
          </ol>
        </div>
        <Guess key={tries.length} pieces={book.all.filter((p) => p.shared)} chosen={guess} onChoose={setGuess} onEnter={() => guess && answer(guess.id)} />
        <div className="row">
          <button disabled={!guess} onClick={() => guess && answer(guess.id)}>
            Guess
          </button>
          <button className="text" style={{ padding: '0 12px' }} onClick={() => answer('')}>
            {marks.length + 1 < CLIPS.length ? 'Skip' : 'Give up'}
          </button>
        </div>
      </div>
      <div className="stack" style={{ gap: 26 }}>
        <div>
          <p className="soft">{longDay(day)}</p>
          <h1 className="huge day">Piece of the day</h1>
        </div>
        <button className="main" style={{ alignSelf: 'flex-start' }} onClick={() => listen(seconds)}>
          Play {seconds} second{seconds > 1 && 's'}
        </button>
      </div>
    </>
  );
}

function Squares({ marks }: { marks: Mark[] }) {
  return (
    <span className="squares" aria-hidden>
      {marks.map((mark, i) => (
        <i key={i} className={mark} />
      ))}
    </span>
  );
}

function Share({ text }: { text: string }) {
  const [said, setSaid] = useState('');
  const share = async () => {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      setSaid('Copied');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setSaid('Couldn’t copy');
    }
  };
  return (
    <button className="main" onClick={() => void share()}>
      <span aria-live="polite">{said || 'Share'}</span>
    </button>
  );
}

interface GuessProps {
  pieces: Piece[];
  chosen: Piece | null;
  onChoose: (piece: Piece | null) => void;
  /** Enter, once something's chosen. */
  onEnter: () => void;
}

/** Type some of a name and pick from what matches. */
function Guess({ pieces, chosen, onChoose, onEnter }: GuessProps) {
  const list = useId();
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const words = plain(text).split(' ').filter(Boolean);
  const found =
    open && words.length
      ? pieces
          .filter((p) => words.every((w) => ` ${plain(named(p))}`.includes(` ${w}`)))
          .sort((a, b) => named(a).localeCompare(named(b)))
          .slice(0, 6)
      : [];
  const choose = (p: Piece) => {
    setText(named(p));
    setOpen(false);
    onChoose(p);
  };
  return (
    <div className="guess">
      <label>
        Guess
        <input
          role="combobox"
          aria-expanded={found.length > 0}
          aria-controls={list}
          aria-activedescendant={found.length ? `${list}${at}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Composer or piece"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setAt(0);
            setOpen(true);
            onChoose(null);
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
            if (step && found.length) {
              e.preventDefault();
              setAt((at + step + found.length) % found.length);
            } else if (e.key === 'Escape') setOpen(false);
            else if (e.key === 'Enter') {
              if (found[at]) choose(found[at]);
              else if (chosen) onEnter();
            }
          }}
        />
      </label>
      <ul id={list} role="listbox" hidden={!found.length}>
        {found.map((p, i) => (
          // Before the box loses focus, which would close the list.
          <li key={p.id} id={`${list}${i}`} role="option" aria-selected={i === at} onPointerDown={(e) => e.preventDefault()} onClick={() => choose(p)}>
            {named(p)}
          </li>
        ))}
      </ul>
    </div>
  );
}
