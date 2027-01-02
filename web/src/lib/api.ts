import { editKey } from './editKey';
import type { AddResult, Library, LocalPiece, Lookup, Note } from './types';

/** '' when the Worker serves the app too. GitHub Pages sets it, in .env.pages. */
const BASE = import.meta.env.VITE_API_URL ?? '';

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

async function request<T>(path: string, init: RequestInit = {}, key = ''): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(key ? { Authorization: `Bearer ${key}` } : {}),
      },
    });
  } catch {
    throw new ApiRequestError(0, 'OFFLINE', "Can't reach the lists. Check your connection.");
  }
  const body = (await res.json().catch(() => null)) as (T & { error?: { code: string; message: string } }) | null;
  if (res.ok && body) return body;
  throw new ApiRequestError(res.status, body?.error?.code ?? `HTTP_${res.status}`, body?.error?.message ?? `That didn't work (${res.status}).`);
}

const send = <T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown) =>
  request<T>(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }, editKey());

export const fetchLibrary = () => request<Library>('/api/library');
/** Throws unless the key is right. */
export const checkKey = (key: string) => request<{ editor: true }>('/api/editor', {}, key);

/** What the API takes: every field it knows, and nothing that only matters here. */
const pieceBody = (p: LocalPiece, lists: string[]) => ({
  title: p.title,
  composer: p.composer,
  year: p.year,
  era: p.era,
  week: p.week ?? null,
  yt: p.yt,
  start: p.start ?? 0,
  end: p.end ?? 0,
  lead: p.lead ?? '',
  inst: p.inst ?? '',
  wiki: p.wiki ?? '',
  recording: p.recording ?? '',
  bpm: p.bpm ?? 0,
  lists,
});

export const addPieces = (pieces: { id: string; piece: LocalPiece; lists: string[] }[]) =>
  send<AddResult>('POST', '/api/pieces', { pieces: pieces.map((p) => ({ id: p.id, ...pieceBody(p.piece, p.lists) })) });
export const savePiece = (id: string, piece: LocalPiece, lists: string[]) =>
  send<{ saved: true }>('PUT', `/api/pieces/${encodeURIComponent(id)}`, pieceBody(piece, lists));
export const deletePiece = (id: string) => send<{ deleted: true }>('DELETE', `/api/pieces/${encodeURIComponent(id)}`);
export const addNotes = (notes: Note[]) => send<{ added: number }>('POST', '/api/notes', { notes });
export const deleteNote = (at: number) => send<{ deleted: true }>('DELETE', `/api/notes/${at}`);
/** What a YouTube video probably is. Saves nothing. */
export const lookUp = (yt: string) => send<Lookup>('POST', '/api/lookup', { yt });
