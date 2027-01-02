import { ALSO_KNOWN, COMPOSERS, NO_PORTRAIT } from '../data/composers';
import { plain } from './text';
import type { LocalPiece } from './types';

interface Summary {
  type: string;
  title: string;
  description?: string;
  extract?: string;
  thumbnail?: { source: string };
  content_urls?: { desktop?: { page?: string } };
}

const FULL: Record<string, string> = {
  ...Object.fromEntries(COMPOSERS.map((n) => [plain(n).split(' ').pop()!, n])),
  ...ALSO_KNOWN,
};

/** "R. Schumann" is Robert, but "Clara Schumann" is looked up as written. */
export function fullName(composer: string): string {
  const key = plain(composer);
  const words = key.split(' ');
  if (FULL[key]) return FULL[key];
  const hit = FULL[words.at(-1)!];
  if (!hit) return composer;
  const full = plain(hit).split(' ');
  return words.slice(0, -1).every((w) => full.some((f) => f.startsWith(w))) ? hit : composer;
}

/** Without "mvt 2", which no article's name has. */
const wholeWork = (title: string) => title.replace(/,? mvt \d+/, '');
const isMusician = (s: Summary | null) => /compos|music/i.test(s?.description ?? '');

export function articleUrl(p: LocalPiece): string {
  if (/^https:\/\//.test(p.wiki ?? '')) return p.wiki!;
  if (p.wiki) return `https://en.wikipedia.org/wiki/${encodeURIComponent(p.wiki.replace(/ /g, '_'))}`;
  return `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(`${p.composer} ${wholeWork(p.title)}`)}`;
}

const summaries = new Map<string, Promise<Summary | null>>();
function summary(title: string): Promise<Summary | null> {
  let found = summaries.get(title);
  if (!found) {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}?redirect=true`;
    found = fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<Summary>) : null))
      .then((j) => (j?.type === 'standard' ? j : null))
      .catch(() => {
        summaries.delete(title); // offline: try again next time
        return null;
      });
    summaries.set(title, found);
  }
  return found;
}

async function articleFor(p: LocalPiece): Promise<Summary | null> {
  let title = p.wiki ?? '';
  if (/^https?:/.test(title)) {
    try {
      title = decodeURIComponent(/\/wiki\/([^?#]+)/.exec(title)?.[1] ?? '');
    } catch {
      title = '';
    }
  }
  if (title) return summary(title);
  // No article set: take the top search hit, but only if it mentions the composer.
  try {
    const q = encodeURIComponent(`${p.composer} ${wholeWork(p.title)}`);
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=1&format=json&origin=*&srsearch=${q}`,
    );
    const hits = (await res.json()) as { query: { search: { title: string }[] } };
    const hit = hits.query.search[0] ? await summary(hits.query.search[0].title) : null;
    const surname = plain(p.composer).split(' ').pop()!;
    return hit && plain(`${hit.title} ${hit.extract}`).includes(surname) ? hit : null;
  } catch {
    return null;
  }
}

function shorten(t: string, n = 170): string {
  if (t.length <= n) return t.replace(/[.\s]+$/, '');
  return t.slice(0, t.lastIndexOf(' ', n)).replace(/[\s,;:.(–-]+$/, '');
}

export interface About {
  /** "German composer, 1685–1750" */
  composer: string;
  extract: string;
  url: string;
}

export async function about(p: LocalPiece): Promise<About> {
  const [article, person] = await Promise.all([
    articleFor(p),
    plain(p.composer) === 'anonymous' ? null : summary(fullName(p.composer)),
  ]);
  const page = article?.content_urls?.desktop?.page ?? '';
  return {
    composer: isMusician(person) ? person!.description!.replace(/ \((.*)\)$/, ', $1') : '',
    extract: article?.extract ? shorten(article.extract) : '',
    url: article?.extract && /^https:\/\/en\.wikipedia\.org\//.test(page) ? page : articleUrl(p),
  };
}

export async function portrait(composer: string): Promise<string> {
  const name = fullName(composer);
  if (plain(name) === 'anonymous' || NO_PORTRAIT.has(name)) return '';
  const person = await summary(name);
  const src = person?.thumbnail?.source ?? '';
  return isMusician(person) && /^https:\/\/[\w.]+\.wikimedia\.org\//.test(src) ? src : '';
}
