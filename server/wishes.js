
import { cleanWishText, VISITOR_ID_LIMIT, WISH_FEED_LIMIT, WISH_TEXT_LIMIT } from '../shared/wishes.js';

const MAX_BODY = 2048;

function json(payload, status = 200, headers = {}) {
  return Response.json(payload, { status, headers: { 'cache-control': 'no-store', ...headers } });
}

async function readPayload(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(MAX_BODY);
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.length > buffer.length) return null;
      buffer.set(value, size);
      size += value.length;
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size)));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function handleWishes(request, store) {
  try {
    if (request.method === 'GET') {
      const wishes = await store.recent(WISH_FEED_LIMIT);
      const etag = '"' + wishes.map(wish => wish.id).join('.') + '"';
      if (request.headers.get('if-none-match') === etag) {
        return new Response(null, { status: 304, headers: { etag, 'cache-control': 'no-store' } });
      }
      return json({ wishes }, 200, { etag });
    }

    if (request.method !== 'POST') {
      return json({ error: '不支持此请求方式。' }, 405, { allow: 'GET, POST' });
    }
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) {
      return json({ error: '请从小镇网页留言。' }, 403);
    }
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return json({ error: '留言格式无效。' }, 415);
    }
    if (Number(request.headers.get('content-length')) > MAX_BODY) {
      return json({ error: '留言太长了。' }, 413);
    }

    const payload = await readPayload(request);
    const visitorId = cleanWishText(payload?.visitorId);
    const message = cleanWishText(payload?.message);
    const id = payload?.id;
    if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) {
      return json({ error: '留言格式无效。' }, 400);
    }
    if (!visitorId || [...visitorId].length > VISITOR_ID_LIMIT) {
      return json({ error: '访客 ID 可填写 1–18 个字。' }, 400);
    }
    if (!message || [...message].length > WISH_TEXT_LIMIT) {
      return json({ error: '祝福语可填写 1–72 个字。' }, 400);
    }

    const wish = await store.add({ id, visitorId, message, createdAt: Date.now() });
    if (wish.visitorId !== visitorId || wish.message !== message) {
      return json({ error: '这条留言已提交，请重新发送。' }, 409);
    }
    return json({ wish }, 201);
  } catch (error) {
    console.error('Wish storage failed:', error);
    return json({ error: '祝福墙暂时离线，请稍后再试。' }, 503);
  }
}
