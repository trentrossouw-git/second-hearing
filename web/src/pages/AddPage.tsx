import { useRef, useState, type FormEvent } from 'react';
import { EditPiece } from '../components/EditPiece';
import { PieceFields, readFields } from '../components/PieceFields';
import { useAction } from '../hooks/useAction';
import { useRefreshLibrary, type PageProps } from '../hooks/useLibrary';
import { addNotes, addPieces, checkKey, lookUp } from '../lib/api';
import { browserState, dropOwn, update, useBrowserState } from '../lib/browser';
import { setEditKey, useIsEditor } from '../lib/editKey';
import { useStage } from '../lib/player';
import { idOf, parseLinks, plain, type Link } from '../lib/text';
import type { Lookup, Piece } from '../lib/types';

export function AddPage({ book }: PageProps) {
  useStage('wide', 'ajar');
  const editor = useIsEditor();
  const [editing, setEditing] = useState<string | null>(null);
  const chosen = editing ? book.byId(editing) : undefined;
  if (chosen) return <EditPiece piece={chosen} book={book} onDone={() => setEditing(null)} />;
  return (
    <div className="add">
      <h1>Add</h1>
      {editor ? (
        <>
          <FromLinks book={book} onEdit={setEditing} />
          <ShareOwn book={book} />
          <button className="text lock" onClick={() => setEditKey('')}>
            Lock
          </button>
        </>
      ) : (
        <Unlock />
      )}
    </div>
  );
}

/** Asks for the edit key, and keeps it once the API has said it's right. */
function Unlock() {
  const { busy, error, run } = useAction();
  const [key, setKey] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await checkKey(key.trim());
      setEditKey(key.trim());
    });
  };
  return (
    <form className="stack gap" onSubmit={submit}>
      <label>
        Edit key
        <input type="password" required autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
      </label>
      <button className="main" disabled={busy}>
        {busy ? 'Checking...' : 'Unlock'}
      </button>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

/** The model makes up composers the video doesn't name, so those need a closer look. */
function warning({ video, guess, problem }: Lookup): string {
  if (!guess) return problem;
  const surname = plain(guess.composer).split(' ').pop();
  if (surname && !plain(`${video.title} ${video.channel}`).split(' ').includes(surname)) {
    return `The video doesn’t name the composer, so check ${guess.composer} is right.`;
  }
  return '';
}

interface Found {
  link: Link;
  lookup: Lookup;
}

/** Paste links, check what each one turned out to be, and add it. */
function FromLinks({ book, onEdit }: PageProps & { onEdit: (id: string) => void }) {
  const looking = useAction();
  const adding = useAction();
  const refresh = useRefreshLibrary();
  const box = useRef<HTMLTextAreaElement>(null);
  /** Links still to do. The first is the one being looked up or checked. */
  const [queue, setQueue] = useState<Link[]>([]);
  const [found, setFound] = useState<Found | null>(null);
  const [added, setAdded] = useState<{ id: string; title: string } | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);

  const next = (links: Link[]) => {
    setQueue(links);
    setFound(null);
    adding.setError('');
    looking.setError('');
    const link = links[0];
    if (!link) return;
    void looking.run(async () => setFound({ link, lookup: await lookUp(link.yt) }));
  };
  const start = (text: string) => {
    const { links, bad } = parseLinks(text);
    setAdded(null);
    setSkipped([]);
    if (bad || !links.length) return looking.setError('That doesn’t look like a YouTube link.');
    const known = new Map(book.all.filter((p) => p.yt).map((p) => [p.yt, p]));
    setSkipped(links.flatMap(({ yt }) => known.get(yt)?.title ?? []));
    next(links.filter(({ yt }) => !known.has(yt)));
    if (box.current) box.current.value = '';
  };
  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const read = readFields(e.currentTarget, undefined, true);
    if ('problem' in read) return adding.setError(read.problem);
    const id = idOf(read.piece);
    if (book.byId(id)) return adding.setError('That piece is already in, with another recording.');
    void adding.run(async () => {
      await addPieces([{ id, piece: read.piece, lists: read.lists }]);
      if (read.lists.length) update(() => ({ addTo: read.lists }));
      await refresh();
      setAdded({ id, title: read.piece.title });
      next(queue.slice(1));
    });
  };

  const left = queue.length;
  const skip = (
    <button type="button" onClick={() => next(queue.slice(1))}>
      {left > 1 ? 'Skip' : 'Cancel'}
    </button>
  );
  return (
    <>
      {!left && (
        <form
          className="gap"
          onSubmit={(e) => {
            e.preventDefault();
            start(box.current?.value ?? '');
          }}
        >
          <label>
            YouTube links
            <textarea
              ref={box}
              rows={1}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              placeholder="https://youtu.be/..."
              onPaste={(e) => {
                const text = e.clipboardData.getData('text');
                // Anything else is left for the person to finish and press Enter.
                if (e.currentTarget.value.trim() || parseLinks(text).bad || !parseLinks(text).links.length) return;
                e.preventDefault();
                start(text);
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }}
            />
          </label>
        </form>
      )}
      <p className="gap" role="status" hidden={!added && !skipped.length && !looking.busy}>
        {added && (
          <>
            {added.title} added.{' '}
            <button type="button" className="text" style={{ minHeight: 0 }} onClick={() => onEdit(added.id)}>
              Edit
            </button>{' '}
          </>
        )}
        {skipped.length > 0 && <span className="soft">Already in: {skipped.join(', ')}. </span>}
        {looking.busy && <span className="soft">Looking...</span>}
      </p>
      {looking.error && (
        <div className="gap">
          <p className="err" role="alert">
            {looking.error}
          </p>
          {left > 0 && (
            <div className="row gap">
              <button type="button" onClick={() => next(queue)}>
                Try again
              </button>
              {skip}
            </div>
          )}
        </div>
      )}
      {found && (
        <form key={found.link.yt} className="gap" onSubmit={add}>
          <p className="soft">
            <a href={`https://youtu.be/${found.link.yt}`} target="_blank" rel="noopener">
              {found.lookup.video.title}
            </a>
            {left > 1 && `, ${left - 1} more to go`}
          </p>
          {warning(found.lookup) && <p className="err">{warning(found.lookup)}</p>}
          <div className="gap">
            <PieceFields piece={draft(found)} book={book} editor lists={browserState().addTo ?? []} error={adding.error} />
          </div>
          <div className="row gap">
            <button className="main" disabled={adding.busy}>
              {adding.busy ? 'Adding...' : 'Add'}
            </button>
            {skip}
          </div>
        </form>
      )}
    </>
  );
}

const draft = ({ link, lookup: { guess } }: Found): Piece => ({
  id: '',
  shared: false,
  own: false,
  lists: [],
  ...(guess ?? { title: '', composer: '', year: '', era: '' }),
  ...link,
});

/** Pieces and notes from before there was a database, which only this browser has. Most have none. */
function ShareOwn({ book }: PageProps) {
  const refresh = useRefreshLibrary();
  const { busy, error, setError, run } = useAction();
  const { pieces: own, notes } = useBrowserState();
  const [list, setList] = useState('');
  const mine = book.all.filter((p) => !p.shared && own[p.id]);
  const needsList = mine.some((p) => !p.week);
  const sharedIds = new Set(book.all.filter((p) => p.shared || own[p.id]).map((p) => p.id));
  const myNotes = notes.filter((n) => sharedIds.has(n.piece) && n.text.trim());
  const count = [
    mine.length && `${mine.length} piece${mine.length === 1 ? '' : 's'}`,
    myNotes.length && `${myNotes.length} note${myNotes.length === 1 ? '' : 's'}`,
  ]
    .filter(Boolean)
    .join(' and ');
  if (!count) return null;

  const share = (e: FormEvent) => {
    e.preventDefault();
    if (needsList && !list.trim()) return setError('Name a list for the pieces that aren’t on the plan.');
    void run(async () => {
      if (mine.length) {
        await addPieces(mine.map((p) => ({ id: p.id, piece: p, lists: p.week ? [] : [list.trim()] })));
      }
      if (myNotes.length) await addNotes(myNotes.map((n) => ({ ...n, text: n.text.trim().slice(0, 300) })));
      const sent = new Set(myNotes.map((n) => n.at));
      dropOwn(...mine.map((p) => p.id));
      update((s) => ({ notes: s.notes.filter((n) => !sent.has(n.at)) }));
      await refresh();
    });
  };
  return (
    <form className="stack big" onSubmit={share}>
      <p>This browser has {count} nobody else can see.</p>
      {needsList && (
        <label>
          List for pieces not on the plan
          <input value={list} onChange={(e) => setList(e.target.value)} />
        </label>
      )}
      <div className="row">
        <button disabled={busy}>{busy ? 'Sharing...' : 'Share them'}</button>
      </div>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
