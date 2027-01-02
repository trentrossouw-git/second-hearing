import { useCallback, useRef, useState } from 'react';

export interface Action {
  /** Something is running. Pressing again meanwhile does nothing. */
  busy: boolean;
  /** What went wrong the last time, until something else is tried. */
  error: string;
  setError: (message: string) => void;
  run: (action: () => Promise<unknown>) => Promise<void>;
}

/** Runs something, says when it's busy so its button can say so, and keeps a failure to show beside it. */
export function useAction(): Action {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);
  const run = useCallback(async (action: () => Promise<unknown>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, error, setError, run };
}
