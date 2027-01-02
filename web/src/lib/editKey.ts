import { useSyncExternalStore } from 'react';

/** The key that lets this browser change the shared lists. Apart from everything else it keeps, and never sent anywhere but the API. */
const KEY = 'second-hearing-edit-key';
const listeners = new Set<() => void>();
let key = '';
try {
  key = localStorage.getItem(KEY) ?? '';
} catch {
  /* private window */
}

export const editKey = (): string => key;

export function setEditKey(next: string): void {
  key = next;
  try {
    if (next) localStorage.setItem(KEY, next);
    else localStorage.removeItem(KEY);
  } catch {
    /* it lasts until the page closes */
  }
  listeners.forEach((fn) => fn());
}

export const useIsEditor = (): boolean =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => key !== '',
  );
