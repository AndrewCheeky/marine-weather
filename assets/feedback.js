/* One Caribbean We Outside – "Enjoying …?" star card and feature requests (shared by both sites).
   Shows once from the 3rd visit, then at most every 3 months; never as the page opens (after 20 s or a scroll);
   optional quiet hours (marine: 3–7 AM). Anything with [data-feedback] (the footer word) opens it on demand.
   Sends stars, then the optional topic / comment / email, to the Apps Script "rate" route. Nothing else about the visitor. */
(() => {
  'use strict';
  const me = document.currentScript, cfg = me ? me.dataset : {};
  const URL = cfg.url || '', SITE = cfg.site === 'marine' ? 'marine' : 'active', NAME = cfg.name || 'We Outside';
  const ACC = cfg.accent || '#fc4c02', ACC_TXT = cfg.accentText || '#fff';
  const QUIET = (cfg.quiet || '').split('-').map(Number);                   // e.g. "3-7" = no automatic card 3–7 AM
  const TOPICS = SITE === 'marine'
    ? [['bank', 'Add a bank'], ['feature', 'New feature'], ['accuracy', 'Forecast accuracy'], ['broken', 'Something’s broken']]
    : [['place', 'Add a place'], ['feature', 'New feature'], ['accuracy', 'Forecast accuracy'], ['broken', 'Something’s broken']];
  const K = {visits: 'fb.visits', last: 'fb.last', sent: 'fb.sentDay'};
  const get = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname) || location.protocol === 'file:';
  const DAY = 864e5, EVERY = 90 * DAY;
  const today = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Jamaica'}).format(new Date());
  const hourJM = () => Number(new Intl.DateTimeFormat('en-GB', {timeZone: 'America/Jamaica', hour: '2-digit', hourCycle: 'h23'}).format(new Date()));

  // Count visits (once per browser session).
  try { if (!sessionStorage.getItem('fb.counted')) { sessionStorage.setItem('fb.counted', '1'); set(K.visits, String(Number(get(K.visits, 0)) + 1)); } } catch {}

  const css = document.createElement('style');
  css.textContent = `
.fb-dim{position:fixed;inset:0;background:rgba(0,0,0,.28);z-index:9998;opacity:0;transition:opacity .2s}
.fb-card{position:fixed;left:10px;right:10px;bottom:12px;max-width:440px;margin:0 auto;background:#fff;color:#242428;border-radius:22px;
  padding:18px 20px 16px;box-shadow:0 -6px 30px rgba(0,0,0,.25);z-index:9999;font:15px/1.4 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;
  transform:translateY(120%);transition:transform .25s ease}
.fb-on .fb-dim{opacity:1}.fb-on .fb-card{transform:none}
.fb-x{position:absolute;right:12px;top:10px;background:none;border:0;font-weight:600;font-size:14px;font-family:inherit;color:#6b6b74;padding:6px;cursor:pointer}
.fb-card h3{font-size:19px;font-weight:800;margin:0 0 4px;color:#242428}.fb-sub{font-size:14px;color:#5d5d66;margin:0 0 12px}
.fb-stars{display:flex;gap:6px;justify-content:center;margin:4px 0}
.fb-stars button{background:none;border:0;font-size:40px;line-height:1;color:#d5d5db;cursor:pointer;padding:2px 4px}
.fb-stars button.on{color:${ACC}}.fb-card button:focus{outline:none}.fb-card button:focus-visible{outline:2px solid ${ACC};outline-offset:2px;border-radius:8px}.fb-hint{text-align:center;font-size:12px;color:#8a8a93;margin-top:4px}
.fb-chips{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0}
.fb-chips button{border:1.5px solid #d6d6dc;background:#fff;border-radius:999px;padding:6px 11px;font-weight:600;font-size:13px;font-family:inherit;color:#3a3a42;cursor:pointer}
.fb-chips button[aria-pressed="true"]{border-color:${ACC};background:${ACC}1a}
.fb-card textarea,.fb-card input{width:100%;box-sizing:border-box;border:1.5px solid #d6d6dc;border-radius:12px;padding:9px 11px;font-size:14px;font-family:inherit;color:#242428;background:#fff}
.fb-card textarea{height:64px;resize:none}.fb-card input{margin-top:8px;font-size:13px}
.fb-row{display:flex;justify-content:space-between;align-items:center;margin-top:12px}
.fb-send{background:${ACC};color:${ACC_TXT};border:0;font-weight:800;font-size:15px;font-family:inherit;padding:10px 22px;border-radius:999px;cursor:pointer}
.fb-skip{background:none;border:0;font-weight:600;font-size:13px;font-family:inherit;color:#6b6b74;cursor:pointer}
.fb-ok{font-size:13px;color:#2f7d3a;font-weight:700;margin:0 0 8px}
.fb-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}
@media (prefers-reduced-motion:reduce){.fb-card,.fb-dim{transition:none}}`;
  document.head.append(css);

  let root = null, stars = 0, id = '';
  const ctx = () => { try { return (window.FB_CONTEXT && window.FB_CONTEXT()) || {}; } catch { return {}; } };
  function send(extra) {
    if (!URL || local) return;
    const c = ctx();
    const q = new URLSearchParams({action: 'rate', id, s: SITE, t: c.island || 'JM', m: c.mode || '', p: c.place || '', r: String(stars), ...extra});
    try { fetch(`${URL}?${q}`, {mode: 'no-cors', keepalive: true, credentials: 'omit'}).catch(() => {}); } catch {}
  }
  function close() {
    if (!root) return;
    set(K.last, String(Date.now()));
    root.classList.remove('fb-on'); const r = root; root = null; setTimeout(() => r.remove(), 260);
    document.removeEventListener('keydown', onKey);
  }
  const onKey = e => { if (e.key === 'Escape') close(); };
  const h = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) v != null && n.setAttribute(k, v); n.append(...kids.filter(x => x != null)); return n; };

  function open() {
    if (root) return;
    stars = 0; id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    root = h('div', {class: 'fb-wrap'});
    const dim = h('div', {class: 'fb-dim'}); dim.addEventListener('click', close);
    const card = h('div', {class: 'fb-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fb-title'});
    root.append(dim, card); document.body.append(root);
    stepStars(card);
    requestAnimationFrame(() => requestAnimationFrame(() => root && root.classList.add('fb-on')));
    document.addEventListener('keydown', onKey);
    set(K.last, String(Date.now()));
  }
  function stepStars(card) {
    const x = h('button', {class: 'fb-x', type: 'button'}, 'Not now ✕'); x.addEventListener('click', close);
    const row = h('div', {class: 'fb-stars', role: 'radiogroup', 'aria-label': 'Rate from 1 to 5 stars'});
    for (let i = 1; i <= 5; i++) {
      const b = h('button', {type: 'button', role: 'radio', 'aria-checked': 'false', 'aria-label': `${i} star${i > 1 ? 's' : ''}`}, '★');
      b.addEventListener('mouseenter', () => row.querySelectorAll('button').forEach((s, j) => s.classList.toggle('on', j < i)));
      b.addEventListener('click', () => {
        if (get(K.sent, '') === today()) { stars = i; stepThanks(card, true); return; }
        stars = i; set(K.sent, today()); send({}); stepMore(card);
      });
      row.append(b);
    }
    row.addEventListener('mouseleave', () => row.querySelectorAll('button').forEach(s => s.classList.remove('on')));
    card.replaceChildren(x, h('h3', {id: 'fb-title'}, `Enjoying ${NAME}?`), h('p', {class: 'fb-sub'}, 'Tap a star. That’s all it takes.'), row,
      h('div', {class: 'fb-hint'}, 'Shown once every few months'));
  }
  function stepMore(card) {
    const x = h('button', {class: 'fb-x', type: 'button'}, 'Close ✕'); x.addEventListener('click', close);
    let topic = '';
    const chips = h('div', {class: 'fb-chips'});
    for (const [k, label] of TOPICS) {
      const b = h('button', {type: 'button', 'aria-pressed': 'false'}, label);
      b.addEventListener('click', () => { topic = topic === k ? '' : k; chips.querySelectorAll('button').forEach(c => c.setAttribute('aria-pressed', String(c === b && topic === k))); });
      chips.append(b);
    }
    const text = h('textarea', {maxlength: '300', 'aria-label': 'What would make it better?', placeholder: 'What would make it better? (optional)'});
    const mail = h('input', {type: 'email', maxlength: '100', autocomplete: 'email', placeholder: 'Email (only if you’d like a reply)'});
    const hp = h('input', {class: 'fb-hp', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true'});
    const skip = h('button', {class: 'fb-skip', type: 'button'}, 'No thanks'); skip.addEventListener('click', close);
    const go = h('button', {class: 'fb-send', type: 'button'}, 'Send');
    go.addEventListener('click', () => {
      if (hp.value) { close(); return; }
      const extra = {}; if (topic) extra.c = topic; if (text.value.trim()) extra.x = text.value.trim().slice(0, 300); if (mail.value.trim()) extra.e = mail.value.trim().slice(0, 100);
      if (Object.keys(extra).length) send(extra);
      stepThanks(card, false);
    });
    card.replaceChildren(x, h('p', {class: 'fb-ok'}, `✓ Thanks for the ${'★'.repeat(stars)} rating!`), h('h3', {id: 'fb-title'}, 'Anything we should add or fix?'),
      h('p', {class: 'fb-sub'}, 'Optional. Your stars are already counted.'), chips, text, mail, hp, h('div', {class: 'fb-row'}, skip, go));
  }
  function stepThanks(card, already) {
    const x = h('button', {class: 'fb-x', type: 'button'}, 'Close ✕'); x.addEventListener('click', close);
    card.replaceChildren(x, h('h3', {id: 'fb-title'}, 'Thank you!'), h('p', {class: 'fb-sub'}, already ? 'You’ve already sent feedback today. Thanks again!' : 'We read every one.'));
    setTimeout(close, 2500);
  }

  // Footer word (or anything with data-feedback) opens it on demand.
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-feedback]'); if (t) { e.preventDefault(); open(); } });

  // Automatic card: 3rd visit or later, at most every 3 months, after the visitor has used the page, not in quiet hours.
  const due = () => Number(get(K.visits, 0)) >= 3 && Date.now() - Number(get(K.last, 0)) >= EVERY &&
    !(QUIET.length === 2 && !isNaN(QUIET[0]) && hourJM() >= QUIET[0] && hourJM() < QUIET[1]);
  if (due() || /[?&]fbtest=1/.test(location.search)) {
    let fired = false;
    const go = () => { if (fired) return; fired = true; window.removeEventListener('scroll', onScroll); if (!document.hidden) open(); };
    const onScroll = () => { if (scrollY > 700) setTimeout(go, 1200); };
    window.addEventListener('scroll', onScroll, {passive: true});
    setTimeout(go, /[?&]fbtest=1/.test(location.search) ? 1500 : 20000);
  }
})();
