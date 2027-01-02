import { useEffect, useState, type ReactNode } from 'react';
import type { Book } from '../lib/book';
import { markHeard } from '../lib/browser';
import { lightFor } from '../lib/light';
import { useLight } from '../lib/player';
import { capital } from '../lib/text';
import type { Piece } from '../lib/types';
import { about, articleUrl, fullName, type About } from '../lib/wikipedia';
import { Face } from './Face';
import { Notes } from './Notes';

const sentence = (t: string) => t.replace(/\.?$/, '.');

/** "Violin, with strings and harpsichord." */
function band({ lead = '', inst = '' }: Piece): string {
  if (!lead) return inst ? sentence(capital(inst)) : '';
  if (!inst) return `${lead} alone.`;
  if (/unaccompanied|varies|version|recording|often|depends/i.test(inst + lead)) return `${sentence(lead)} ${sentence(capital(inst))}`;
  return `${lead}, with ${sentence(inst.replace(/, ([^,]*)$/, ' and $1'))}`;
}

/** What the piece was: shown once the curtain opens. */
export function Answer({ piece: p, book, top, children }: { piece: Piece; book: Book; top?: ReactNode; children?: ReactNode }) {
  const [info, setInfo] = useState<About | null>(null);
  useEffect(() => {
    let current = true;
    setInfo(null);
    void about(p).then((found) => current && setInfo(found));
    return () => {
      current = false;
    };
    // Only for another piece, not each time the lists are fetched again.
  }, [p.id, p.wiki]);
  useEffect(() => {
    if (p.unseen) markHeard(p.id);
  }, [p.id, p.unseen]);

  useLight(lightFor(p.era));

  const when = [capital(p.year), p.era].filter(Boolean).join(', ');
  const link = (text: string) => (
    <a href={info?.url ?? articleUrl(p)} target="_blank" rel="noopener" title="Wikipedia, CC BY-SA">
      {text}
    </a>
  );
  return (
    <>
      <div className="stack">
        {top}
        <h1>{p.title}</h1>
        <div className="who">
          <Face composer={p.composer} />
          <p>
            {fullName(p.composer)}
            <br />
            <span className="soft">{info?.composer}</span>
          </p>
        </div>
        <p>
          {when && `${when}. `}
          {band(p)}
        </p>
        <p className="wiki">
          {!info ? '\u00a0' : info.extract ? <>{info.extract} ... {link('read more')}</> : link('Wikipedia')}
        </p>
        <Notes piece={p} book={book} />
      </div>
      {children}
    </>
  );
}
