import { useEffect } from 'react';
import { Answer } from '../components/Answer';
import type { PageProps } from '../hooks/useLibrary';
import { play, useStage } from '../lib/player';
import { backHref } from '../lib/router';

export function ListenPage({ id, book }: PageProps & { id: string }) {
  const piece = book.byId(id);
  useStage('', 'open');
  useEffect(() => {
    if (piece?.yt) void play(piece);
    else window.location.hash = 'pieces';
    // The same recording carries on when the lists are fetched again.
  }, [id, piece?.yt]);
  if (!piece?.yt) return null;
  return (
    <Answer
      piece={piece}
      book={book}
      top={
        <a className="soft" style={{ alignSelf: 'flex-start' }} href={backHref()}>
          ← Back
        </a>
      }
    />
  );
}
