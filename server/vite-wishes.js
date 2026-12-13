
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { WISH_API_PATH } from '../shared/wishes.js';
import { handleWishes } from './wishes.js';
import { createWishFileStore } from './wish-file-store.js';

export function localWishes() {
  function attach(server) {
    const store = createWishFileStore(resolve(server.config.root, '.wishes.local'));
    server.middlewares.use((incoming, outgoing, next) => {
      const url = new URL(incoming.url ?? '/', 'http://' + (incoming.headers.host || 'localhost'));
      if (url.pathname !== WISH_API_PATH) return next();

      const method = incoming.method || 'GET';
      const request = new Request(url, {
        method,
        headers: incoming.headers,
        ...(method === 'POST' ? { body: Readable.toWeb(incoming), duplex: 'half' } : {}),
      });
      handleWishes(request, store)
        .then(async response => {
          const body = response.body ? Buffer.from(await response.arrayBuffer()) : undefined;
          outgoing.writeHead(response.status, Object.fromEntries(response.headers));
          outgoing.end(body);
        })
        .catch(next);
    });
  }

  return { name: 'local-wishes', configureServer: attach, configurePreviewServer: attach };
}
