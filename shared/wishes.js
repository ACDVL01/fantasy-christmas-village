
export const WISH_API_PATH = '/api/wishes';
export const VISITOR_ID_LIMIT = 18;
export const WISH_TEXT_LIMIT = 72;
export const WISH_FEED_LIMIT = 3;

export function cleanWishText(value) {
  return typeof value === 'string'
    ? value.normalize('NFC').replace(/\s+/gu, ' ').replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, '').trim()
    : '';
}

export function newestWishFirst(a, b) {
  return b.createdAt - a.createdAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);
}
