import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import orchestraSvg from '../assets/orchestra.svg?raw';
import type { Book } from '../lib/book';
import { startCurtain } from '../lib/curtain';
import { fromStart, peek, samePart, skipAhead, toggle, usePlayer, warmUp } from '../lib/player';
import { currentOrchestra } from '../lib/stageOrchestra';
import { Room } from './Room';

// Filled in once and then left alone: YouTube swaps the first two for its players,
// and lib/orchestra.js draws in the second.
const SCREEN = { __html: '<div class="on"><div id="yt0"></div></div><div><div id="yt1"></div></div>' };
const ORCHESTRA = { __html: orchestraSvg };

let curtainStarted = false;

export function Stage({ book }: { book: Book | null }) {
  const el = useRef<HTMLElement>(null);
  const layout = usePlayer((s) => s.layout);
  const curtain = usePlayer((s) => s.curtain);
  const playing = usePlayer((s) => s.playing);
  const light = usePlayer((s) => s.light);
  const lastLight = useRef('');
  if (light) lastLight.current = light; // stays while it fades out
  const open = curtain === 'open';

  useEffect(() => {
    if (!el.current || curtainStarted) return;
    curtainStarted = true;
    startCurtain(el.current);
  }, []);
  // Once the page has settled. It can't be made while the stage is hidden.
  useEffect(() => {
    if (layout === 'wide') return;
    const timer = setTimeout(warmUp, 1200);
    return () => clearTimeout(timer);
  }, [layout]);
  useLayoutEffect(() => currentOrchestra()?.run(curtain === 'house' && layout !== 'wide'), [curtain, layout]);
  useEffect(() => {
    const o = currentOrchestra();
    if (o) o.playing = playing;
  }, [playing]);

  return (
    <section id="stage" ref={el} aria-label="Stage" className={curtain} hidden={layout === 'wide'}>
      <div id="light" className={light && open ? 'on' : undefined} style={{ '--light': lastLight.current } as CSSProperties}>
        <div className="specks" />
      </div>
      <div className="screen" dangerouslySetInnerHTML={SCREEN} />
      <Room />
      <div id="orch" dangerouslySetInnerHTML={ORCHESTRA} />
      <div className="drape l" />
      <div className="drape r" />
      <NoteNow book={book} open={open} />
      <div id="dock">
        <Trouble />
        <div id="controls">{layout !== 'show' && layout !== 'hero' && <Controls open={open} />}</div>
      </div>
    </section>
  );
}

/** A note, for six seconds from the moment it's about. */
function NoteNow({ book, open }: { book: Book | null; open: boolean }) {
  const now = usePlayer((s) => s.now);
  const time = usePlayer((s) => s.time);
  const last = useRef('');
  const note = open && now ? book?.notesFor(now.id).filter((n) => time >= n.t && time < n.t + 6).pop() : undefined;
  if (note) last.current = note.text; // stays while it fades out
  return (
    <p id="popnote" role="status" className={note ? 'on' : undefined}>
      {last.current}
    </p>
  );
}

function Trouble() {
  const trouble = usePlayer((s) => s.trouble);
  const canPeek = usePlayer((s) => s.canPeek);
  const swap = usePlayer((s) => s.swap);
  // No space between these when there's nothing to say: the box hides only when it's empty.
  const text: ReactNode = trouble && (
    <>
      {trouble} {canPeek && <button onClick={peek}>Show video</button>}{' '}
      {swap && <button onClick={swap}>Play a different piece</button>}
    </>
  );
  return (
    <p id="trouble" role="status">
      {text}
    </p>
  );
}

export function PlayButton() {
  const showsPause = usePlayer((s) => s.playing || !s.loaded);
  return <button onClick={toggle}>{showsPause ? 'Pause' : 'Play'}</button>;
}

function Controls({ open }: { open: boolean }) {
  const now = usePlayer((s) => s.now);
  const clip = usePlayer((s) => s.clip);
  if (!now || clip) return null;
  return (
    <>
      <PlayButton />
      {open ? (
        <>
          <button onClick={fromStart}>From start</button>
          <button onClick={samePart}>Same part</button>
        </>
      ) : (
        <button onClick={skipAhead}>Skip ahead</button>
      )}
    </>
  );
}
