import { useRef, type FormEvent } from 'react';
import { useAction } from '../hooks/useAction';
import { useRefreshLibrary } from '../hooks/useLibrary';
import { addNotes, deleteNote } from '../lib/api';
import type { Book } from '../lib/book';
import { update } from '../lib/browser';
import { useIsEditor } from '../lib/editKey';
import { currentTime, seek, usePlayer } from '../lib/player';
import { clock } from '../lib/text';
import type { Note, Piece } from '../lib/types';

/** Things to listen for in a piece. With the edit key they're for everyone, otherwise for this browser. */
export function Notes({ piece, book }: { piece: Piece; book: Book }) {
  const editor = useIsEditor();
  const refresh = useRefreshLibrary();
  const { busy, error, run } = useAction();
  const input = useRef<HTMLInputElement>(null);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const text = input.current?.value.trim();
    if (!text) return input.current?.focus();
    const note: Note = { piece: piece.id, t: currentTime(), text, at: Date.now() };
    void run(async () => {
      if (editor && piece.shared) {
        await addNotes([note]);
        await refresh();
      } else {
        update((s) => ({ notes: [...s.notes, note] }));
      }
      if (input.current) input.current.value = '';
    });
  };

  const remove = (note: Note) =>
    run(async () => {
      if (editor && book.isSharedNote(note.at)) {
        await deleteNote(note.at);
        await refresh();
      }
      update((s) => ({ gone: { ...s.gone, [`n${note.at}`]: 1 }, notes: s.notes.filter((n) => n.at !== note.at) }));
    });

  return (
    <div>
      <ul className="notes">
        {book.notesFor(piece.id).map((n) => (
          <li key={n.at}>
            <button className="text" onClick={() => seek(n.t)}>
              {clock(n.t)}
            </button>
            <span>{n.text}</span>
            <button className="text" aria-label="Delete note" onClick={() => void remove(n)}>
              ×
            </button>
          </li>
        ))}
      </ul>
      <form className="addnote" onSubmit={add}>
        <NoteTime />
        <input ref={input} aria-label="Note" placeholder="Add a note" autoComplete="off" maxLength={300} />
        <button className="text" disabled={busy}>
          Save
        </button>
      </form>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Apart, so the rest doesn't redraw as the time ticks. */
function NoteTime() {
  return <span className="soft">{clock(usePlayer((s) => s.time))}</span>;
}
