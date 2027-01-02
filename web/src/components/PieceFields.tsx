import { enrich, type Book } from '../lib/book';
import { clock, parseYt, secs } from '../lib/text';
import { ERAS, type Era, type LocalPiece, type Piece } from '../lib/types';

/** Lists that only mean something in the app. The database has neither. */
export const sharedLists = (p: Piece | undefined): string[] =>
  (p?.lists ?? []).filter((n) => n !== 'Plan' && n !== 'Wildcards');

export const nextWeek = (book: Book): number => Math.max(0, ...book.planned.map((p) => p.week ?? 0)) + 1;

interface PieceFieldsProps {
  piece?: Piece;
  /** What to suggest for a piece that isn't on the plan. */
  week: number;
  editor: boolean;
  error: string;
}

/** Everything about one piece. Read back with readFields. */
export function PieceFields({ piece: p, week, editor, error }: PieceFieldsProps) {
  const text = (label: string, name: string, value: string | number | undefined, more = {}) => (
    <label>
      {label}
      <input name={name} defaultValue={value || ''} {...more} />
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
          <select name="era" defaultValue={p ? p.era : ERAS[0]}>
            {p && !p.era && <option value="">Not known</option>}
            {ERAS.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </label>
        {editor ? (
          text('Lists, with commas between', 'lists', sharedLists(p).join(', '))
        ) : (
          <label>
            List
            <select name="where" defaultValue={p?.unseen ? 'unseen' : 'plan'}>
              <option value="plan">Plan</option>
              <option value="unseen">Wildcards</option>
            </select>
          </label>
        )}
        {text(editor ? 'Week, if it’s on the plan' : 'Week', 'week', p?.week ?? (editor ? '' : week), {
          type: 'number',
          min: 1,
          max: 53,
        })}
        {text('YouTube link', 'yt', p?.yt && `https://youtu.be/${p.yt}`)}
        <div className="two" style={{ gridTemplateColumns: '1fr 1fr' }}>
          {text('Start', 'start', p?.start && clock(p.start), { placeholder: '0:00' })}
          {text('End', 'end', p?.end && clock(p.end))}
        </div>
        {text('Lead instrument', 'lead', p?.lead)}
        {text('Other instruments', 'inst', p?.inst)}
        {text('Wikipedia article', 'wiki', p?.wiki)}
        {editor && text('Recording', 'recording', p?.recording)}
        {editor && text('Tempo, in beats a minute', 'bpm', p?.bpm, { type: 'number', min: 0, max: 400, step: 'any' })}
      </div>
      <p className="err gap" role="alert">
        {error}
      </p>
    </>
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
  if (editor && !week && !lists.length) return { problem: 'Give it a week or a list.' };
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
