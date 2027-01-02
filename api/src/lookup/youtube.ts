import { ApiError, logError } from '../lib/errors';
import type { Env, Video } from '../types';

/** A video's title and channel. YouTube gives these to anyone, without a key. */
export async function videoDetails(env: Env, yt: string): Promise<Video> {
  const url = new URL('/oembed', env.YOUTUBE_TEST_URL ?? 'https://www.youtube.com');
  url.searchParams.set('format', 'json');
  url.searchParams.set('url', `https://www.youtube.com/watch?v=${yt}`);
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  } catch (e) {
    logError('youtube_unreachable', e);
    throw new ApiError(502, 'YOUTUBE_DOWN', "YouTube didn't answer. Try again.");
  }
  if (res.status === 401 || res.status === 403) {
    throw new ApiError(422, 'VIDEO_BLOCKED', "That video is private or can't be played on other sites. Try another recording.");
  }
  if (res.status === 400 || res.status === 404) throw new ApiError(404, 'NO_VIDEO', "There's no video at that link.");
  const body = (await res.json().catch(() => null)) as { title?: unknown; author_name?: unknown } | null;
  if (!res.ok || typeof body?.title !== 'string') {
    logError('youtube_failed', `status ${res.status}`);
    throw new ApiError(502, 'YOUTUBE_DOWN', "YouTube didn't answer. Try again.");
  }
  // Auto-made channels are "Krystian Zimerman - Topic".
  return { title: body.title.slice(0, 300), channel: String(body.author_name ?? '').replace(/ - Topic$/, '').slice(0, 100) };
}
