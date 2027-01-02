import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PieceFields, nextWeek, readFields, sharedLists } from '../components/PieceFields';
import { useAction } from '../hooks/useAction';
import { useRefreshLibrary, type PageProps } from '../hooks/useLibrary';
import { deletePiece, savePiece } from '../lib/api';
import { met, ready } from '../lib/book';
import { dropOwn, keepPiece, update, useBrowserState, useSaveFailed, without } from '../lib/browser';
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
  const top = useRef(0);

  const edit = (id: string) => {
    top.current = window.scrollY;
    setEditing(id);
  };
  useEffect(() => {
    window.scrollTo(0, editing ? 0 : top.current);
  }, [editing]);

  const chosen = editing ? book.byId(editing) : undefined;
  if (chosen) return <Edit piece={chosen} week={nextWeek(book)} onDone={() => setEditing(null)} />;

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
          <a className="pill" href="#add">
            Add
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

function Edit({ piece, week, onDone }: { piece: Piece; week: number; onDone: () => void }) {
  const editor = useIsEditor();
  const refresh = useRefreshLibrary();
  const { busy, error, setError, run } = useAction();
  const { id } = piece;

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const read = readFields(e.currentTarget, piece, editor);
    if ('problem' in read) return setError(read.problem);
    void run(async () => {
      if (editor) {
        await savePiece(id, read.piece, read.lists);
        dropOwn(id);
        await refresh();
      } else keepPiece(id, read.piece);
      onDone();
    });
  };
  const remove = () => {
    const everyone = editor && piece.shared;
    if (!window.confirm(everyone ? 'Delete this piece for everyone?' : 'Delete this piece?')) return;
    void run(async () => {
      if (everyone) {
        await deletePiece(id);
        dropOwn(id);
        await refresh();
      } else update((s) => ({ pieces: without(s.pieces, id), gone: { ...s.gone, [id]: Date.now() } }));
      onDone();
    });
  };
  return (
    <>
      <h1>Edit</h1>
      {editor && <p className="soft">{piece.shared ? 'Changes are for everyone.' : 'Saving shares this piece with everyone.'}</p>}
      <form className="gap" onSubmit={save}>
        <PieceFields piece={piece} week={week} editor={editor} error={error} />
        <div className="row gap">
          <button className="main" disabled={busy}>
            {busy ? 'Saving...' : 'Save'}
          </button>
          <button type="button" onClick={onDone}>
            Cancel
          </button>
          <button type="button" className="text" disabled={busy} onClick={remove}>
            Delete
          </button>
        </div>
      </form>
    </>
  );
}
