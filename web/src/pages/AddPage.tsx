import { useRef, useState, type FormEvent } from 'react';
import { PieceFields, nextWeek, readFields } from '../components/PieceFields';
import { useAction } from '../hooks/useAction';
import { useRefreshLibrary, type PageProps } from '../hooks/useLibrary';
import { addNotes, addPieces, checkKey, lookUp } from '../lib/api';
import { dropOwn, keepPiece, update, useBrowserState } from '../lib/browser';
import { setEditKey, useIsEditor } from '../lib/editKey';
import { useStage } from '../lib/player';
import { rowsToPieces, table } from '../lib/rows';
import { idOf, parseYt, plain } from '../lib/text';
import type { LocalPiece, Lookup, Piece } from '../lib/types';

const COLUMNS = ['Week', 'Piece', 'Composer', 'Year', 'Era', 'YouTube'];

export function AddPage({ book }: PageProps) {
  useStage('wide', 'ajar');
  const editor = useIsEditor();
  return (
    <>
      <h1>Add</h1>
      <div className="two gap" style={{ gap: '44px 60px' }}>
        {editor ? <Editing book={book} /> : <Unlock />}
        <PasteRows book={book} />
      </div>
      <OnePiece book={book} />
    </>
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
    <form className="stack" onSubmit={submit}>
      <h2>Shared lists</h2>
      <p className="soft">With the edit key, what you add and change is for everyone. Without it, it stays in this browser.</p>
      <label>
        Edit key
        <input type="password" required autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
      </label>
      <button className="main" disabled={busy}>
        {busy ? 'Checking...' : 'Unlock'}
      </button>
      <p className="err" role="alert">
        {error}
      </p>
    </form>
  );
}

/** Unlocked. Also where pieces and notes from before, kept in this browser, can be shared. */
function Editing({ book }: PageProps) {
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
    <form className="stack" onSubmit={share}>
      <h2>Shared lists</h2>
      <p className="soft">Unlocked. What you add and change is for everyone.</p>
      {count && (
        <>
          <p>This browser has {count} nobody else can see.</p>
          {needsList && (
            <label>
              List for pieces not on the plan
              <input value={list} onChange={(e) => setList(e.target.value)} />
            </label>
          )}
        </>
      )}
      <div className="row">
        {count && (
          <button className="main" disabled={busy}>
            {busy ? 'Sharing...' : 'Share them'}
          </button>
        )}
        <button type="button" onClick={() => setEditKey('')}>
          Lock
        </button>
      </div>
      <p className="err" role="alert">
        {error}
      </p>
    </form>
  );
}

function PasteRows({ book }: PageProps) {
  const editor = useIsEditor();
  const refresh = useRefreshLibrary();
  const { busy, error, run } = useAction();
  const [done, setDone] = useState<{ added: number; already: number; bad: number } | null>(null);
  const [copy, setCopy] = useState('Copy column names');

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const list = String(form.get('list') ?? '').trim();
    const planned = editor ? !list : form.get('where') === 'plan';
    setDone(null);
    void run(async () => {
      const { out, bad } = rowsToPieces(table(String(form.get('rows'))), planned);
      const rows = new Map<string, LocalPiece>(out.map((p) => [idOf(p), p]));
      const pieces = [...rows].map(([id, piece]) => ({ id, piece, lists: list ? [list] : [] }));
      if (editor) {
        const r = pieces.length ? await addPieces(pieces) : { added: 0, already: 0 };
        await refresh();
        return setDone({ ...r, bad });
      }
      const fresh = pieces.filter((p) => !book.byId(p.id));
      for (const { id, piece } of fresh) {
        const { week, unseen: _unseen, ...rest } = piece;
        keepPiece(id, planned ? { ...rest, week } : { ...rest, unseen: true });
      }
      setDone({ added: fresh.length, already: pieces.length - fresh.length, bad });
    });
  };
  const copyColumns = async () => {
    try {
      await navigator.clipboard.writeText(COLUMNS.join('\t'));
      setCopy('Copied');
    } catch {
      setCopy(COLUMNS.join(', '));
    }
  };
  return (
    <form className="stack" onSubmit={submit}>
      <h2>Paste rows</h2>
      <p className="soft">From any spreadsheet, with its column names. Piece and Composer are needed.</p>
      <label>
        Rows
        <textarea name="rows" rows={5} required />
      </label>
      {editor ? (
        <label>
          List
          <input name="list" list="lists" placeholder="Empty for the plan, by Week" autoComplete="off" />
          <datalist id="lists">
            {book.listNames
              .filter((n) => n !== 'Plan' && n !== 'Wildcards')
              .map((n) => (
                <option key={n} value={n} />
              ))}
          </datalist>
        </label>
      ) : (
        <label>
          List
          <select name="where">
            <option value="plan">Plan</option>
            <option value="unseen">Wildcards</option>
          </select>
        </label>
      )}
      <div className="row">
        <button className="main" disabled={busy}>
          {busy ? 'Adding...' : 'Add'}
        </button>
        <button type="button" onClick={() => void copyColumns()}>
          {copy}
        </button>
      </div>
      <p role="status">
        {done && (
          <>
            {done.added} added{done.already > 0 && `, ${done.already} already in`}
            {done.bad > 0 && `, ${done.bad} skipped`}.{' '}
            {done.added > 0 && (
              <a href="#pieces" style={{ color: 'var(--red)' }}>
                See them
              </a>
            )}
          </>
        )}
      </p>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

function OnePiece({ book }: PageProps) {
  const editor = useIsEditor();
  const refresh = useRefreshLibrary();
  const { busy, error, setError, run } = useAction();
  const [added, setAdded] = useState({ n: 0, title: '' });
  const form = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<Piece | undefined>();
  /** Counts up so the form starts again with the new details in it. */
  const [drafts, setDrafts] = useState(0);
  const fill = ({ guess }: Lookup, link: { yt: string; start: number }) => {
    // Where it's going may have been typed already.
    const typed = new FormData(form.current ?? undefined);
    const lists = String(typed.get('lists') ?? '').split(',').map((n) => n.trim()).filter(Boolean); // prettier-ignore
    const week = Number(typed.get('week')) || undefined;
    const known = guess ?? { title: '', composer: '', year: '', era: '' as const };
    setDraft({ id: '', shared: false, own: false, ...known, ...link, lists, week });
    setDrafts((n) => n + 1);
    setAdded((a) => ({ ...a, title: '' }));
    setError('');
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAdded((a) => ({ ...a, title: '' }));
    const read = readFields(e.currentTarget, undefined, editor);
    if ('problem' in read) return setError(read.problem);
    const id = idOf(read.piece);
    if (book.byId(id)) return setError('Already in.');
    void run(async () => {
      if (editor) {
        await addPieces([{ id, piece: read.piece, lists: read.lists }]);
        await refresh();
      } else keepPiece(id, read.piece);
      setDraft(undefined);
      setAdded((a) => ({ n: a.n + 1, title: read.piece.title }));
    });
  };
  return (
    <section className="big">
      <h2>One piece</h2>
      {editor && <FromLink key={`link-${added.n}`} book={book} onFound={fill} />}
      {/* A new key empties the form once a piece is in. */}
      <form key={`${added.n}-${drafts}-${editor}`} ref={form} className="gap" onSubmit={submit}>
        <PieceFields piece={draft} week={nextWeek(book)} editor={editor} error={error} />
        <button className="main gap" disabled={busy}>
          {busy ? 'Adding...' : 'Add'}
        </button>
        <p className="gap" role="status">
          {added.title && `${added.title} added.`}
        </p>
      </form>
    </section>
  );
}

/** The model makes up composers the video doesn't name, so those need a closer look. */
function warning({ video, guess, problem }: Lookup): string {
  if (!guess) return problem;
  const surname = plain(guess.composer).split(' ').pop();
  if (surname && !plain(`${video.title} ${video.channel}`).split(' ').includes(surname)) {
    return `The video doesn’t name the composer, so ${guess.composer} may be wrong. Check the rest too before adding.`;
  }
  return 'Check these before adding. The year, era and instruments are the likeliest to be wrong.';
}

/** Paste a link, and the form below is filled in with what the video probably is. */
function FromLink({ book, onFound }: PageProps & { onFound: (found: Lookup, link: { yt: string; start: number }) => void }) {
  const { busy, error, setError, run } = useAction();
  const [found, setFound] = useState<Lookup | null>(null);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFound(null);
    const link = parseYt(new FormData(e.currentTarget).get('link'));
    if (!link) return setError('That doesn’t look like a YouTube link.');
    const already = book.all.find((p) => p.yt === link.yt);
    if (already) return setError(`Already in, as ${already.title} by ${already.composer}.`);
    void run(async () => {
      const result = await lookUp(link.yt);
      setFound(result);
      onFound(result, link);
    });
  };
  return (
    <form className="stack gap" onSubmit={submit}>
      <label>
        Start from a YouTube link
        <input name="link" required autoComplete="off" placeholder="https://youtu.be/..." />
      </label>
      <button className="main" disabled={busy}>
        {busy ? 'Looking...' : 'Fill in'}
      </button>
      <p role="status">
        {found && (
          <>
            {warning(found)}{' '}
            <span className="soft">
              The video is “{found.video.title}”{found.video.channel && `, from ${found.video.channel}`}.
            </span>
          </>
        )}
      </p>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
