import type { FormEvent } from 'react';
import { useAction } from '../hooks/useAction';
import { useRefreshLibrary } from '../hooks/useLibrary';
import { deletePiece, savePiece } from '../lib/api';
import type { Book } from '../lib/book';
import { dropOwn, keepPiece, update, without } from '../lib/browser';
import { useIsEditor } from '../lib/editKey';
import type { Piece } from '../lib/types';
import { PieceFields, readFields } from './PieceFields';

/** One piece's details, to change or delete. */
export function EditPiece({ piece, book, onDone }: { piece: Piece; book: Book; onDone: () => void }) {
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
        <PieceFields piece={piece} book={book} editor={editor} error={error} />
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
