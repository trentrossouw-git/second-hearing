import { describe, expect, it } from 'vitest';
import { mergePieces } from '../../web/src/lib/book';
import { toCsv } from '../../web/src/lib/rows';
import { idOf, parseLinks, parseYt, secs } from '../../web/src/lib/text';

describe('the download', () => {
  it('has a row for each piece, with commas and quotes kept apart', () => {
    const piece = { title: 'A "quoted", piece', composer: 'Dvořák', year: 'c. 1890', era: 'Romantic' as const, yt: 'zfP29uN33L8', start: 65, end: 0, lead: 'Cellos', inst: 'a, b', wiki: '', recording: '', bpm: 131 };
    const all = mergePieces({ pieces: [{ ...piece, id: idOf(piece), week: 3, at: 0, lists: [] }], notes: [] }, { pieces: {}, notes: [], gone: {}, log: [], heard: {}, off: {}, names: [], card: null });
    expect(toCsv(all).split('\n')[1]).toBe('"A ""quoted"", piece",Dvořák,c. 1890,Romantic,3,Plan,https://www.youtube.com/watch?v=zfP29uN33L8,1:05,,Cellos,"a, b",,,131');
  });
});

describe('links and times', () => {
  it('finds the video in any kind of YouTube link', () => {
    for (const link of ['https://youtu.be/zfP29uN33L8', 'https://www.youtube.com/watch?list=x&v=zfP29uN33L8', 'https://youtube.com/shorts/zfP29uN33L8', 'zfP29uN33L8']) {
      expect(parseYt(link)?.yt, link).toBe('zfP29uN33L8');
    }
    expect(parseYt('https://example.com/video')).toBeNull();
    expect(parseLinks('https://youtu.be/zfP29uN33L8\n\nhttps://youtu.be/rGO9LpZTpRU?t=5 https://youtu.be/zfP29uN33L8')).toEqual({ links: [{ yt: 'zfP29uN33L8', start: 0 }, { yt: 'rGO9LpZTpRU', start: 5 }], bad: false });
    expect(parseLinks('https://youtu.be/zfP29uN33L8 hello').bad).toBe(true);
    expect([secs('1:05'), secs('1h1m1s'), secs('90'), secs('')]).toEqual([65, 3661, 90, 0]);
  });
});
