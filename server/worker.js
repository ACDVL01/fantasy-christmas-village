
import { WISH_API_PATH } from '../shared/wishes.js';
import { handleWishes } from './wishes.js';

const columns = 'id, visitor_id AS visitorId, message, created_at AS createdAt';

function createWishDatabase(db) {
  return {
    async recent(limit) {
      const result = await db.prepare(
        'SELECT ' + columns + ' FROM wishes ORDER BY created_at DESC, id DESC LIMIT ?',
      ).bind(limit).all();
      return result.results;
    },

    async add(wish) {
      const [, result] = await db.batch([
        db.prepare(
          'INSERT INTO wishes (id, visitor_id, message, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING',
        ).bind(wish.id, wish.visitorId, wish.message, wish.createdAt),
        db.prepare('SELECT ' + columns + ' FROM wishes WHERE id = ?').bind(wish.id),
      ]);
      return result.results[0];
    },
  };
}

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === WISH_API_PATH) {
      return handleWishes(request, createWishDatabase(env.WISH_DB));
    }
    return env.ASSETS.fetch(request);
  },
};
