/** Run by run.sh, against a fresh local database. */
import assert from 'node:assert/strict';

const BASE = process.argv[2];
const KEY = 'end-to-end-edit-key';
const PAGES = 'https://trentrossouw-git.github.io';

async function call(method, path, { body, key = KEY, origin } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
      ...(origin ? { Origin: origin } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, headers: res.headers, body: await res.json().catch(() => null) };
}
const library = async () => (await call('GET', '/api/library', { key: null })).body;
const find = async (id) => (await library()).pieces.find((p) => p.id === id);
const check = async (name, run) => {
  await run();
  console.log(`✓ ${name}`);
};
const details = { title: 'Gymnopédie No. 1', composer: 'Satie', year: '1888', era: 'Impressionist', yt: 'S-Xm7s9eGxU' };
const satie = { id: 'satie-gymnopedie-no-1', ...details };

await check('everything from the sheet and pieces.js is there', async () => {
  const { pieces, notes } = await library();
  assert.equal(pieces.length, 27);
  assert.equal(pieces.filter((p) => p.lists.includes('Trent')).length, 20);
  assert.deepEqual(pieces.filter((p) => p.lists.includes('Allan')).map((p) => p.title), ['Symphony No. 8']);
  assert.equal(pieces.filter((p) => p.week === 1).length, 6);
  assert.ok(pieces.every((p) => p.yt.length === 11));
  assert.equal(pieces[6].recording, 'Michael Korstick');
  assert.deepEqual(notes, []);
});

await check('GitHub Pages may call it, and other sites may not', async () => {
  const allowed = (r) => r.headers.get('access-control-allow-origin');
  assert.equal(allowed(await call('GET', '/api/library', { origin: PAGES })), PAGES);
  assert.equal(allowed(await call('GET', '/api/library', { origin: 'https://example.com' })), null);
  const ask = await fetch(`${BASE}/api/pieces/x`, {
    method: 'OPTIONS',
    headers: { Origin: PAGES, 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'authorization,content-type' },
  });
  assert.equal(ask.status, 204);
  assert.match(ask.headers.get('access-control-allow-headers'), /authorization/i);
  // A refusal has to be readable too, or the app can't say what went wrong.
  const refused = await call('GET', '/api/editor', { key: 'wrong', origin: PAGES });
  assert.equal(allowed(refused), PAGES);
});

await check('nothing changes without the edit key', async () => {
  const writes = [
    ['POST', '/api/pieces', { pieces: [{ ...satie, week: 2 }] }],
    ['PUT', `/api/pieces/${satie.id}`, { ...details, week: 2 }],
    ['DELETE', '/api/pieces/liszt-un-sospiro'],
    ['POST', '/api/notes', { notes: [{ piece: 'liszt-un-sospiro', t: 1, text: 'x', at: 1 }] }],
    ['DELETE', '/api/notes/1'],
    ['GET', '/api/editor'],
  ];
  for (const [method, path, body] of writes) {
    for (const key of [null, 'wrong', `${KEY}x`]) assert.equal((await call(method, path, { body, key })).status, 401, `${method} ${path}`);
  }
  assert.equal((await library()).pieces.length, 27);
  assert.deepEqual((await call('GET', '/api/editor')).body, { editor: true });
});

await check('adding pieces makes their list and skips ones already in', async () => {
  const r = await call('POST', '/api/pieces', {
    body: { pieces: [{ ...satie, lists: ['Sam'] }, { id: 'liszt-un-sospiro', title: 'Changed', composer: 'Liszt', week: 3, lists: ['trent', 'Sam'] }] },
  });
  assert.equal(r.status, 201);
  assert.deepEqual(r.body, { added: 1, already: 1 });
  assert.deepEqual((await find(satie.id)).lists, ['Sam']);
  const liszt = await find('liszt-un-sospiro');
  assert.equal(liszt.title, 'Un sospiro');
  assert.equal(liszt.week, 3);
  assert.deepEqual(liszt.lists.sort(), ['Sam', 'Trent']);
});

await check('saving a piece changes all of it', async () => {
  const before = Date.now();
  assert.equal((await call('PUT', `/api/pieces/${satie.id}`, { body: { ...details, title: 'Gymnopédie', start: 5, week: 4 } })).status, 200);
  const p = await find(satie.id);
  assert.equal(p.title, 'Gymnopédie');
  assert.equal(p.start, 5);
  assert.equal(p.week, 4);
  assert.deepEqual(p.lists, []);
  assert.ok(p.at >= before);
});

await check('bad pieces are refused, and say why', async () => {
  for (const [change, message] of [
    [{ title: ' ' }, /name of the piece/],
    [{ yt: 'https://youtu.be/x' }, /YouTube/],
    [{ era: 'Jazz' }, /era/],
    [{ week: 54 }, /1 to 53/],
    [{ week: null }, /week or a list/],
    [{ lists: ['Plan'] }, /another name/],
  ]) {
    const r = await call('PUT', `/api/pieces/${satie.id}`, { body: { ...details, week: 4, ...change } });
    assert.equal(r.status, 400, JSON.stringify(change));
    assert.match(r.body.error.message, message);
  }
  assert.equal((await call('PUT', '/api/pieces/Not%20an%20id', { body: { ...details, week: 1 } })).status, 400);
});

await check('notes are kept with their piece', async () => {
  const at = Date.now();
  const notes = [
    { piece: satie.id, t: 12, text: "The left hand's <b>waltz</b>", at },
    { piece: 'not-shared', t: 1, text: 'Left out', at: at + 1 },
  ];
  assert.deepEqual((await call('POST', '/api/notes', { body: { notes } })).body, { added: 1 });
  assert.deepEqual((await call('POST', '/api/notes', { body: { notes } })).body, { added: 0 });
  assert.deepEqual((await library()).notes, [notes[0]]);
  await call('DELETE', `/api/notes/${at}`);
  assert.deepEqual((await library()).notes, []);
  await call('POST', '/api/notes', { body: { notes } });
});

await check('deleting a piece takes its notes and empty lists', async () => {
  await call('DELETE', `/api/pieces/${satie.id}`);
  const after = await library();
  assert.equal(after.pieces.length, 27);
  assert.deepEqual(after.notes, []);
  await call('DELETE', '/api/pieces/dvorak-symphony-no-8');
  assert.ok((await library()).pieces.every((p) => !p.lists.includes('Allan')));
});

await check('an unknown address is an error, not the app', async () => {
  assert.equal((await call('GET', '/api/nothing')).status, 404);
});
