import { useEffect, useRef, useState, type FormEvent } from 'react';
import { EditPiece } from '../components/EditPiece';
import { sharedLists } from '../components/PieceFields';
import { useAction } from '../hooks/useAction';
import { useRefreshLibrary, type PageProps } from '../hooks/useLibrary';
import { savePiece } from '../lib/api';
import { met, ready } from '../lib/book';
import { dropOwn, keepPiece, useBrowserState, useSaveFailed } from '../lib/browser';
import { useIsEditor } from '../lib/editKey';
import { useStage } from '../lib/player';
import { listenHref, listHref } from '../lib/router';
import { toCsv } from '../lib/rows';
import { parseYt } from '../lib/text';
import type { Piece } from '../lib/types';
import { weekDates } from '../lib/weeks';

function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export function PiecesPage({ book }: PageProps) {
  useStage('wide', 'ajar');
  const [editing, setEditing] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const state = useBrowserState();
  const saveFailed = useSaveFailed();
  const editor = useIsEditor();
  const top = useRef(0);

  const edit = (id: string) => {
    top.current = window.scrollY;
    setEditing(id);
  };
  useEffect(() => {
    window.scrollTo(0, editing ? 0 : top.current);
  }, [editing]);

  const chosen = editing ? book.byId(editing) : undefined;
  if (chosen) return <EditPiece piece={chosen} book={book} onDone={() => setEditing(null)} />;

  const weeks = [...new Set(book.planned.map((p) => p.week ?? 0))].sort((a, b) => b - a);
  const lists = [...new Set(book.unseen.flatMap((p) => p.lists))];
  const row = (p: Piece) => (
    <Row key={p.id} piece={p} hidden={!!p.unseen && !met(state, p.id) && !showAll} onEdit={() => edit(p.id)} />
  );
  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>Pieces</h1>
        <div className="row">
          <a className={editor ? 'pill' : 'pill text'} href="#add">
            {editor ? 'Add' : 'Unlock'}
          </a>
          <button onClick={() => download('second-hearing.csv', toCsv(book.all))}>Download as CSV</button>
        </div>
      </div>
      {saveFailed && <p className="err gap">This browser isn’t saving changes.</p>}
      {weeks.map((w) => {
        const pieces = book.planned.filter((p) => (p.week ?? 0) === w);
        return (
          <section key={w} className="week">
            <div className="head">
              <h2>Week {w}</h2>
              <span className="soft">{weekDates(w)}</span>
              {ready(pieces).length > 0 && (
                <a className="pill" href={`#test-${w}`}>
                  Test
                </a>
              )}
            </div>
            {pieces.map(row)}
          </section>
        );
      })}
      {lists.map((name) => {
        const pieces = book.unseen.filter((p) => p.lists.includes(name));
        return (
          <section key={name} className="week">
            <div className="head">
              <h2>{name}</h2>
              <span className="soft">{pieces.length}</span>
              {pieces.some((p) => !met(state, p.id)) && (
                <button onClick={() => setShowAll(!showAll)}>{showAll ? 'Hide' : 'Show'}</button>
              )}
              {ready(pieces).length > 0 && (
                <a className="pill" href={listHref(name)}>
                  Test
                </a>
              )}
            </div>
            {pieces.map(row)}
          </section>
        );
      })}
    </>
  );
}

function Row({ piece: p, hidden, onEdit }: { piece: Piece; hidden: boolean; onEdit: () => void }) {
  const editor = useIsEditor();
  const { log } = useBrowserState();
  const tries = log.filter((x) => x.id === p.id);
  const score = tries.length ? `${tries.filter((x) => x.ok).length}/${tries.length}` : '';
  return (
    <div className="piece">
      <span className="what">
        {hidden ? <span className="soft">Hidden</span> : p.yt ? <a href={listenHref(p.id)}>{p.title}</a> : p.title}
      </span>
      <span className="soft">{!hidden && p.composer}</span>
      <span className="soft">{!hidden && (score || p.year)}</span>
      {editor || p.own ? (
        <button className="text" onClick={onEdit}>
          Edit
        </button>
      ) : (
        <span />
      )}
      {!p.yt && <AddLink piece={p} hidden={hidden} />}
    </div>
  );
}

/** For a piece with no recording yet. */
function AddLink({ piece: p, hidden }: { piece: Piece; hidden: boolean }) {
  const editor = useIsEditor();
  const refresh = useRefreshLibrary();
  const { busy, error, run } = useAction();
  const input = useRef<HTMLInputElement>(null);
  const save = (e: FormEvent) => {
    e.preventDefault();
    const link = parseYt(input.current?.value);
    if (!link) {
      input.current?.setCustomValidity('Paste a YouTube video link');
      input.current?.reportValidity();
      return;
    }
    void run(async () => {
      const { id, lists: _lists, shared, own: _own, ...rest } = { ...p, ...link };
      if (editor && shared) {
        await savePiece(id, rest, sharedLists(p));
        dropOwn(id);
        await refresh();
      } else keepPiece(id, rest);
    });
  };
  const search = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${p.composer} ${p.title.replace('mvt', 'movement')}`)}`;
  return (
    <form onSubmit={save}>
      <input
        ref={input}
        aria-label={`YouTube link for ${hidden ? 'hidden piece' : p.title}`}
        placeholder="YouTube link"
        onInput={(e) => e.currentTarget.setCustomValidity('')}
      />
      <button disabled={busy}>Save</button>
      <a className="pill" href={search} target="_blank" rel="noopener">
        Search
      </a>
      {error && <span className="err">{error}</span>}
    </form>
  );
}
