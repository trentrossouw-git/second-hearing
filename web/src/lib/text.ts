/** Lower case, no accents, no punctuation: for comparing names however they're typed. */
export const plain = (s: unknown): string =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const idOf = (p: { composer: string; title: string }): string =>
  plain(`${p.composer} ${p.title}`).replace(/ /g, '-');

/** Seconds as 3:07. */
export const clock = (t: number): string => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** "3:07", "1h2m3s" or "187" as seconds. */
export function secs(value: unknown): number {
  const s = String(value ?? '').trim();
  if (!s) return 0;
  if (/h|m|s/.test(s)) {
    const unit = (u: string) => Number(new RegExp(`(\\d+)${u}`).exec(s)?.[1] ?? 0);
    return unit('h') * 3600 + unit('m') * 60 + unit('s');
  }
  return s.split(':').reduce((a, b) => a * 60 + (Number(b) || 0), 0);
}

export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export interface Link {
  yt: string;
  start: number;
}

/** The video in a YouTube link, or in a bare id. */
export function parseYt(s: unknown): Link | null {
  const t = String(s ?? '').trim();
  const m =
    /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/.exec(t) ?? /^([\w-]{11})$/.exec(t);
  return m ? { yt: m[1]!, start: secs(/[?&](?:t|start)=([\dhms]+)/.exec(t)?.[1]) } : null;
}

/** Several links, with spaces or new lines between. Each video once. */
export function parseLinks(text: string): { links: Link[]; bad: boolean } {
  const found = text.split(/\s+/).filter(Boolean).map(parseYt);
  const links = new Map(found.flatMap((l) => (l ? [[l.yt, l] as const] : [])));
  return { links: [...links.values()], bad: found.includes(null) };
}

/** A year to sort by, from "1741", "pub. 1725" or "early 1700s". */
export function yearOf(s: string): number | null {
  const m = /\d{4}/.exec(s);
  if (!m) return null;
  if (!/\d{4}s/.test(s)) return Number(m[0]);
  return Number(m[0]) + (/late/.test(s) ? 80 : /mid/.test(s) ? 50 : /early/.test(s) ? 15 : 50);
}

/** How many years out a vague date may be. */
export const slack = (s: string): number => (/\d{4}s/.test(s) ? 20 : /c\./.test(s) ? 5 : 0);

export function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length; i > 1; ) {
    const j = Math.floor(Math.random() * i--);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
