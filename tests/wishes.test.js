import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWishFileStore } from '../server/wish-file-store.js';
import { handleWishes } from '../server/wishes.js';

const url = 'http://localhost/api/wishes';
const post = (store, id, message, origin = 'http://localhost') =>
  handleWishes(new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ id: id.repeat(32), visitorId: 'Elf', message }),
  }), store);

test('wishes survive reload, deduplicate retries and support conditional reads', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'village-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = createWishFileStore(dir);
  const first = await post(store, 'a', ' Merry  Christmas ');
  assert.equal(first.status, 201);
  assert.deepEqual(await first.json(), await (await post(store, 'a', 'Merry Christmas')).json());
  assert.equal((await post(store, 'a', 'changed')).status, 409);
  const feed = await handleWishes(new Request(url), createWishFileStore(dir));
  const { wishes } = await feed.json();
  assert.equal(wishes.length, 1);
  assert.equal(wishes[0].message, 'Merry Christmas');
  const request = new Request(url, { headers: { 'if-none-match': feed.headers.get('etag') } });
  assert.equal((await handleWishes(request, store)).status, 304);
  for (const id of ['b', 'c', 'd']) await post(store, id, 'Snow');
  assert.equal((await (await handleWishes(request, store)).json()).wishes.length, 3);
});

test('rejects invalid wishes before writing', async () => {
  assert.equal((await post(null, 'a', '  ')).status, 400);
  assert.equal((await post(null, 'a', 'x'.repeat(73))).status, 400);
  assert.equal((await post(null, 'a', 'Hi', 'https://example.org')).status, 403);
});
