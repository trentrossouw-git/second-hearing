import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchLibrary } from '../lib/api';
import { makeBook, type Book } from '../lib/book';
import { useBrowserState } from '../lib/browser';
import { useIsEditor } from '../lib/editKey';
import type { Library } from '../lib/types';

const QUERY = ['library'];
/** The last lists this browser saw, so it opens straight away and still works if the API doesn't. */
const SAVED = 'second-hearing-library';

function saved(): Library | undefined {
  try {
    return (JSON.parse(localStorage.getItem(SAVED) ?? 'null') as Library | null) ?? undefined;
  } catch {
    return undefined;
  }
}

async function load(): Promise<Library> {
  const library = await fetchLibrary();
  try {
    localStorage.setItem(SAVED, JSON.stringify(library));
  } catch {
    /* it'll be fetched again next time */
  }
  return library;
}

/** What every page is given. */
export interface PageProps {
  book: Book;
}

export function useBook(): { book: Book | null; error: Error | null; retry: () => void } {
  const query = useQuery({ queryKey: QUERY, queryFn: load, initialData: saved, initialDataUpdatedAt: 0, retry: 1 });
  const browser = useBrowserState();
  const editor = useIsEditor();
  const library = query.data;
  const book = useMemo(() => (library ? makeBook(library, browser, editor) : null), [library, browser, editor]);
  return { book, error: query.error, retry: () => void query.refetch() };
}

/** Call after changing the shared lists. */
export function useRefreshLibrary(): () => Promise<void> {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: QUERY });
}
