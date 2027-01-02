import { useState } from 'react';
import { enrich, type Book } from '../lib/book';
import { clock, parseYt, secs } from '../lib/text';
import { ERAS, type Era, type LocalPiece, type Piece } from '../lib/types';

/** Lists that only mean something in the app. The database has neither. */
export const sharedLists = (p: Piece | undefined): string[] =>
  (p?.lists ?? []).filter((n) => n !== 'Plan' && n !== 'Wildcards');

const nextWeek = (book: Book): number => Math.max(0, ...book.planned.map((p) => p.week ?? 0)) + 1;

interface PieceFieldsProps {
  piece?: Piece;
  book: Book;
  editor: boolean;
  /** Lists to start with, for a piece that isn't on any yet. */
  lists?: string[];
  error: string;
}

/** Everything about one piece, with what's rarely needed under More. Read back with readFields. */
export function PieceFields({ piece: p, book, editor, lists, error }: PieceFieldsProps) {
  const [more, setMore] = useState(false);
  const text = (label: string, name: string, value: string | number | undefined, props = {}) => (
    <label>
      {label}
      <input name={name} defaultValue={value || ''} autoComplete="off" {...props} />
    </label>
  );
  return (
    <>
      <div className="two">
        {text('Piece', 'title', p?.title, { required: true })}
        {text('Composer', 'composer', p?.composer, { required: true })}
        {text('Year', 'year', p?.year)}
        <label>
          Era
          <select name="era" defaultValue={p?.era ?? ''}>
            {!p?.era && <option value="">Not known</option>}
            {ERAS.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </label>
        {editor &&
          text('Tempo', 'bpm', p?.bpm, { type: 'number', min: 1, max: 400, step: 'any', placeholder: 'Beats a minute' })}
      </div>
      {editor && <ListPicker book={book} chosen={lists ?? sharedLists(p)} />}
      {/* A browser can't point at a problem in something closed, so that opens it. */}
      <details className="gap" open={more} onToggle={(e) => setMore(e.currentTarget.open)} onInvalid={() => setMore(true)}>
        <summary>More</summary>
        <div className="two">
          {!editor && (
            <label>
              List
              <select name="where" defaultValue={p?.unseen ? 'unseen' : 'plan'}>
                <option value="plan">Plan</option>
                <option value="unseen">Wildcards</option>
              </select>
            </label>
          )}
          {text('Week, if it’s on the plan', 'week', p?.week ?? (editor ? '' : nextWeek(book)), {
            type: 'number',
            min: 1,
            max: 53,
          })}
          {text('YouTube link', 'yt', p?.yt && `https://youtu.be/${p.yt}`)}
          {text('Start', 'start', p?.start && clock(p.start), { placeholder: '0:00' })}
          {text('End', 'end', p?.end && clock(p.end))}
          {text('Lead instrument', 'lead', p?.lead)}
          {text('Other instruments', 'inst', p?.inst)}
          {text('Wikipedia article', 'wiki', p?.wiki)}
          {editor && text('Recording', 'recording', p?.recording)}
        </div>
      </details>
      {error && (
        <p className="err gap" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/** The shared lists as buttons, and a box for a new one. */
function ListPicker({ book, chosen }: { book: Book; chosen: string[] }) {
  const [on, setOn] = useState(chosen);
  const [adding, setAdding] = useState(false);
  const names = [...new Set([...book.all.flatMap(sharedLists), ...on])];
  const toggle = (name: string) => setOn(on.includes(name) ? on.filter((n) => n !== name) : [...on, name]);
  const create = (name: string) => {
    const typed = name.trim();
    const known = names.find((n) => n.toLowerCase() === typed.toLowerCase());
    if (typed) setOn((old) => [...new Set([...old, known ?? typed])]);
    setAdding(false);
  };
  return (
    <div className="row gap" role="group" aria-label="Lists">
      {names.map((name) => (
        <button key={name} type="button" aria-pressed={on.includes(name)} onClick={() => toggle(name)}>
          {name}
        </button>
      ))}
      {adding ? (
        <input
          className="newlist"
          aria-label="New list"
          placeholder="Name"
          maxLength={60}
          autoComplete="off"
          autoFocus
          onBlur={(e) => create(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
        />
      ) : (
        <button type="button" className="text" onClick={() => setAdding(true)}>
          New list
        </button>
      )}
      <input type="hidden" name="lists" value={on.join(',')} />
    </div>
  );
}

/** The form as a piece and the shared lists it goes on, or what's wrong with it. */
export function readFields(
  form: HTMLFormElement,
  old: Piece | undefined,
  editor: boolean,
): { piece: LocalPiece; lists: string[] } | { problem: string } {
  const data = new FormData(form);
  const get = (name: string) => String(data.get(name) ?? '').trim();
  const link = parseYt(get('yt'));
  if (get('yt') && !link) return { problem: 'That doesn’t look like a YouTube link.' };
  const lists = get('lists')
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);
  const week = Number(get('week')) || 0;
  if (editor && !week && !lists.length) return { problem: 'Pick a list, or give it a week under More.' };
  const planned = editor ? week > 0 : get('where') !== 'unseen';
  return {
    lists,
    piece: enrich({
      title: get('title'),
      composer: get('composer'),
      year: get('year'),
      era: get('era') as Era | '',
      yt: link?.yt ?? '',
      start: secs(get('start')) || link?.start || 0,
      end: secs(get('end')),
      lead: get('lead'),
      inst: get('inst'),
      wiki: get('wiki'),
      recording: editor ? get('recording') : (old?.recording ?? ''),
      bpm: editor ? Number(get('bpm')) || 0 : (old?.bpm ?? 0),
      ...(planned ? { week: week || 1 } : { unseen: true }),
    }),
  };
}
