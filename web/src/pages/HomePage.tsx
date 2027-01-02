import { useEffect, useState, type CSSProperties } from 'react';
import type { PageProps } from '../hooks/useLibrary';
import { useStage } from '../lib/player';
import { listenHref } from '../lib/router';
import { plain } from '../lib/text';
import { weekNow, weekWord } from '../lib/weeks';

const surname = (c: string) =>
  plain(c).split(' ').length > 2 && !/ (des|ii)/i.test(c) ? (c.split(' ').pop() ?? c) : c;

export function HomePage({ book }: PageProps) {
  // Drawn first, and then the curtain opens on it.
  const [ready, setReady] = useState(false);
  useStage('hero', ready ? 'room' : 'ajar');
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 350);
    return () => clearTimeout(timer);
  }, []);
  const pieces = [...book.planned].sort((a, b) => (a.week ?? 0) - (b.week ?? 0));
  const now = Math.max(1, weekNow());
  const weeks = [...new Set(pieces.map((p) => p.week ?? 0))];
  const week = weeks.filter((w) => w <= now).pop() ?? weeks[0] ?? now;

  // A long list rolls, with enough copies to fill the space.
  const loops = pieces.length > 6;
  const copies = loops ? Math.ceil(12 / pieces.length) + 1 : 1;
  const style = { '--time': `${pieces.length * 3.5}s`, '--copies': copies } as CSSProperties;
  return (
    <>
      <div className="title">
        <h1 className="huge">
          Second
          <br />
          Hearing
        </h1>
        <a className="pill main" href="#test">
          Start
        </a>
      </div>
      <section className="this">
        <h2>Week {weekWord(week)}</h2>
        <div className={loops ? 'reel loop' : 'reel'} style={style}>
          <div>
            {[...Array(copies).keys()].map((copy) => (
              <ol key={copy} aria-hidden={copy > 0 || undefined}>
                {pieces.map((p) => (
                  <li key={p.id}>
                    <a href={p.yt ? listenHref(p.id) : '#pieces'} tabIndex={copy > 0 ? -1 : undefined}>
                      {surname(p.composer)}, {p.title}
                    </a>
                  </li>
                ))}
              </ol>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
