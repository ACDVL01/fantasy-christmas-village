
import { randomUUID } from 'node:crypto';
import { link, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { newestWishFirst } from '../shared/wishes.js';

export function createWishFileStore(directory) {
  const cache = new Map();

  async function read(filename) {
    const cached = cache.get(filename);
    if (cached) return cached;
    const wish = JSON.parse(await readFile(join(directory, filename), 'utf8'));
    cache.set(filename, wish);
    return wish;
  }

  return {
    async recent(limit) {
      let files;
      try {
        files = await readdir(directory);
      } catch (error) {
        if (error.code === 'ENOENT') return [];
        throw error;
      }
      const wishes = await Promise.all(files.filter(filename => /^[a-f0-9]{32}\.json$/.test(filename)).map(read));
      return wishes.sort(newestWishFirst).slice(0, limit);
    },

    async add(wish) {
      await mkdir(directory, { recursive: true });
      const filename = wish.id + '.json';
      const pending = join(directory, '.' + wish.id + '.' + randomUUID() + '.tmp');
      try {
        await writeFile(pending, JSON.stringify(wish), { flag: 'wx' });
        // Publish the completed record atomically and preserve the first submission on retry.
        try {
          await link(pending, join(directory, filename));
          cache.set(filename, wish);
          return wish;
        } catch (error) {
          if (error.code !== 'EEXIST') throw error;
          return await read(filename);
        }
      } finally {
        await rm(pending, { force: true });
      }
    },
  };
}
