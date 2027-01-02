import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

const PAGES = ['home', 'today', 'pieces', 'games', 'add', 'test', 'wildcard', 'timeline', 'buzzer', 'bingo', 'odd', 'card'] as const;
/** Hash routing, so every view can be linked to on GitHub Pages without server rewrites. */
export type Page = (typeof PAGES)[number] | 'listen' | 'list';

export interface Route {
  page: Page;
  /** A piece's id, a list's name or a week. */
  param: string;
}

export function parseHash(hash: string): Route {
  let h = hash.slice(1);
  try {
    h = decodeURIComponent(h);
  } catch {
    /* a stray % */
  }
  const [, page, param] = /^(listen|list|test)-(.*)$/.exec(h) ?? [];
  if (page) return { page: page as Page, param: param ?? '' };
  return { page: PAGES.find((p) => p === h) ?? 'home', param: '' };
}

export const listenHref = (id: string) => `#listen-${id}`;
export const listHref = (name: string) => `#list-${encodeURIComponent(name)}`;

/** Where Back goes from a piece. */
let from: 'home' | 'pieces' = 'home';
export const backHref = () => `#${from}`;

function arrive(): Route {
  const route = parseHash(window.location.hash);
  if (route.page !== 'listen') from = route.page === 'pieces' ? 'pieces' : 'home';
  return route;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(arrive);
  useEffect(() => {
    // At once, so that a page sliding in is already the new one.
    const onChange = () => flushSync(() => setRoute(arrive()));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
