import { useId, useRef, type ReactNode } from 'react';
import { update, useBrowserState, without } from '../lib/browser';
import { useStage } from '../lib/player';

interface SetupProps {
  name: string;
  how: ReactNode;
  /** Names to start the players' box with. Left out for a game without players. */
  players?: string[];
  lists: string[];
  error: string;
  clearError: () => void;
  onStart: (players: string[]) => void;
  /** What else to choose, above the lists. */
  options?: ReactNode;
  children?: ReactNode;
}

/** The page before a game: how it works, who's playing, and which lists to draw from. */
export function Setup({ name, how, players, lists, error, clearError, onStart, options, children }: SetupProps) {
  const form = useId();
  const input = useRef<HTMLInputElement>(null);
  const { names, off } = useBrowserState();
  useStage('', 'ajar');

  const start = () => {
    if (!players) return onStart([]);
    const given = (input.current?.value ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);
    update(() => ({ names: given }));
    onStart(given.length ? given : ['Me']);
  };
  const toggle = (list: string) => {
    clearError();
    update((s) => ({ off: s.off[list] ? without(s.off, list) : { ...s.off, [list]: 1 } }));
  };

  return (
    <>
      <form
        id={form}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
      >
        <p>{how}</p>
        {players && (
          <label>
            Players
            <input ref={input} defaultValue={(names.length >= players.length ? names : players).join(', ')} />
          </label>
        )}
        {options}
        {lists.length > 1 && (
          <div>
            <p className="soft" style={{ marginBottom: 8 }}>
              Lists
            </p>
            <div className="row" role="group" aria-label="Lists">
              {lists.map((n) => (
                <button key={n} type="button" aria-pressed={!off[n]} onClick={() => toggle(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="err" role="alert">
          {error}
        </p>
        {children}
      </form>
      <div className="stack" style={{ gap: 30 }}>
        <Title>{name}</Title>
        <button className="main" form={form}>
          Start
        </button>
      </div>
    </>
  );
}

interface PickProps {
  label: string;
  options: readonly [value: number, text: string][];
  value: number;
  onPick: (value: number) => void;
}

/** One of a few, as buttons. */
export function Pick({ label, options, value, onPick }: PickProps) {
  return (
    <div>
      <p className="soft" style={{ marginBottom: 8 }}>
        {label}
      </p>
      <div className="row" role="group" aria-label={label}>
        {options.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A choice this browser remembers for next time. */
export function usePick(name: string, usual: number): [number, (value: number) => void] {
  const { picks } = useBrowserState();
  return [picks?.[name] ?? usual, (value) => update((s) => ({ picks: { ...s.picks, [name]: value } }))];
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <h1 className="huge" style={{ fontSize: 'clamp(64px,7vw,104px)' }}>
      {children}
    </h1>
  );
}
