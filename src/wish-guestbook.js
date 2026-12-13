
import { cleanWishText, newestWishFirst, VISITOR_ID_LIMIT, WISH_API_PATH, WISH_FEED_LIMIT, WISH_TEXT_LIMIT } from '../shared/wishes.js';

const SYNC_INTERVAL = 2000;
const VISITOR_STORAGE_KEY = 'winter-village-visitor-id';

function randomHex(size) {
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function visitorId() {
  try {
    const saved = cleanWishText(localStorage.getItem(VISITOR_STORAGE_KEY));
    if (saved && [...saved].length <= VISITOR_ID_LIMIT) return saved;
  } catch {
    // The composer still works when browser storage is disabled.
  }
  return '访客-' + randomHex(3).toUpperCase();
}

export function mountWishGuestbook({ onFeed, onView }) {
  const dock = document.querySelector('#wish-dock');
  const trigger = document.querySelector('#wish-trigger');
  const panel = document.querySelector('#wish-panel');
  const form = document.querySelector('#wish-form');
  const visitor = document.querySelector('#wish-visitor');
  const message = document.querySelector('#wish-message');
  const counter = document.querySelector('#wish-count');
  const submit = document.querySelector('#wish-submit');
  const status = document.querySelector('#wish-status');
  let currentVisitor = visitorId();
  let wishes = [];
  let etag = '';
  let revision = 0;
  let timer;
  let refreshing = false;
  let submitting = false;
  let draftRequest;

  visitor.value = currentVisitor;

  function setStatus(text, kind = '') {
    status.textContent = text;
    status.dataset.kind = kind;
    status.hidden = !text;
  }

  function updateCounter() {
    const count = [...cleanWishText(message.value)].length;
    counter.textContent = count + '/' + WISH_TEXT_LIMIT;
    counter.classList.toggle('is-over-limit', count > WISH_TEXT_LIMIT);
  }

  function setOpen(open, returnFocus = false) {
    panel.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) {
      // On touch screens let the visitor choose a field before opening the keyboard.
      (matchMedia('(pointer: coarse)').matches ? panel : message).focus({ preventScroll: true });
    } else if (returnFocus) {
      trigger.focus({ preventScroll: true });
    }
  }

  function scheduleRefresh() {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(refresh, SYNC_INTERVAL);
  }

  async function refresh() {
    if (refreshing || document.hidden) return;
    clearTimeout(timer);
    refreshing = true;
    const versionAtStart = revision;
    try {
      const response = await fetch(WISH_API_PATH, {
        cache: 'no-store',
        headers: etag ? { 'if-none-match': etag } : {},
        signal: AbortSignal.timeout?.(8000),
      });
      if (versionAtStart !== revision) return;
      if (response.status === 304) {
        onFeed(wishes, 'ready');
        return;
      }
      if (!response.ok) throw new Error('Wish feed unavailable');
      const feed = await response.json();
      if (revision !== versionAtStart) return;
      if (!Array.isArray(feed.wishes)) throw new Error('Invalid wish feed');
      wishes = feed.wishes;
      etag = response.headers.get('etag') || '';
      onFeed(wishes, 'ready');
    } catch {
      if (versionAtStart === revision) onFeed(wishes, 'error');
    } finally {
      refreshing = false;
      scheduleRefresh();
    }
  }

  async function send(event) {
    event.preventDefault();
    if (submitting) return;
    const author = cleanWishText(visitor.value) || currentVisitor;
    const text = cleanWishText(message.value);
    if ([...author].length > VISITOR_ID_LIMIT) {
      setStatus('访客 ID 最多 18 个字。', 'error');
      visitor.focus();
      return;
    }
    if (!text || [...text].length > WISH_TEXT_LIMIT) {
      setStatus(text ? '祝福语最多 72 个字。' : '请先写下一句祝福。', 'error');
      message.focus();
      return;
    }
    if (draftRequest?.visitorId !== author || draftRequest?.message !== text) {
      draftRequest = { id: randomHex(16), visitorId: author, message: text };
    }
    submitting = true;
    submit.disabled = true;
    setStatus('正在挂上祝福…');
    try {
      const response = await fetch(WISH_API_PATH, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(draftRequest),
        signal: AbortSignal.timeout?.(10000),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.wish) {
        if (response.status === 409) draftRequest = undefined;
        setStatus(body?.error || '发送失败，请再试一次。', 'error');
        return;
      }

      const wish = body.wish;
      revision += 1;
      etag = '';
      wishes = [wish, ...wishes.filter(item => item.id !== wish.id)].sort(newestWishFirst).slice(0, WISH_FEED_LIMIT);
      onFeed(wishes, 'ready');
      void refresh();

      currentVisitor = author;
      try { localStorage.setItem(VISITOR_STORAGE_KEY, author); } catch { /* private mode */ }
      if (cleanWishText(message.value) === text) message.value = '';
      updateCounter();
      draftRequest = undefined;
      setStatus('祝福已挂上墙。', 'success');
    } catch {
      setStatus('暂时连不上祝福墙，请再试一次。', 'error');
    } finally {
      submitting = false;
      submit.disabled = false;
    }
  }

  trigger.addEventListener('click', () => setOpen(panel.hidden));
  document.querySelector('#wish-close').addEventListener('click', () => setOpen(false, true));
  document.querySelector('#wish-view').addEventListener('click', () => {
    setOpen(false, true);
    onView();
  });
  document.addEventListener('pointerdown', event => {
    if (!panel.hidden && !dock.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) {
      setOpen(false, true);
      event.preventDefault();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(timer);
    else void refresh();
  });
  message.addEventListener('input', updateCounter);
  form.addEventListener('submit', send);
  updateCounter();
  void refresh();

  return { open: () => setOpen(true) };
}
