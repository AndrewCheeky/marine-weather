// Search-engine and sharing extras, run at the end of build-site.mjs on the finished _site/:
//  - a visible "in words" forecast section in index.html (below the bank details), so search engines and
//    anyone without JavaScript can read today's conditions and each bank's status;
//  - canonical, share (Open Graph / X) and structured-data tags on every page;
//  - sitemap.xml and robots.txt.
import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const OUT = '_site', SITE = 'https://marine.islandsoutside.com/', TZ = 'America/Jamaica';
const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const readJson = async f => { try { return JSON.parse(await readFile(join(OUT, f), 'utf8')); } catch { return null; } };
const ft = m => Math.round(m * 3.281 * 10) / 10;
const dayName = d => new Intl.DateTimeFormat('en-GB', {timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short'}).format(new Date(d + 'T12:00:00Z'));
const todayJM = () => new Intl.DateTimeFormat('en-CA', {timeZone: TZ}).format(new Date());

const h12 = hh => { const n = +String(hh).slice(0, 2); return `${n % 12 || 12} ${n < 12 ? 'AM' : 'PM'}`; };

// Today's remaining daylight (6 AM–5 PM) at each bank, or tomorrow's once today's daylight is mostly over.
async function bankLines() {
  const banks = (await readJson('banks/banks.json')) || [], files = {};
  for (const b of banks) files[b.key] = await readJson(`banks/hourly/${b.key}-24h.json`);
  const daylight = (f, day) => (f && f.hours || []).filter(h => h.day === day && +h.hour >= 6 && +h.hour <= 17 && h.metrics);
  const today = todayJM(), tomorrow = new Date(Date.parse(today + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
  const anyFile = Object.values(files).find(Boolean);
  const day = anyFile && daylight(anyFile, today).length >= 3 ? today : tomorrow;
  // Each bank's status for that day (GREEN / YELLOW or AMBER / RED), from the day's forecast poster data.
  const poster = ((await readJson(`instagram/generated/seven-day-${day}.json`)) || {}).poster || {};
  const st = {}; (poster.areas || []).forEach(a => { if (a && a.key) st[a.key] = String(a.status || '').toUpperCase(); });
  const WORD = {GREEN: 'good', YELLOW: 'take care', AMBER: 'take care', RED: 'rough'};
  const out = [], rated = []; let newest = null, from = null;
  for (const b of banks) {
    const f = files[b.key], hrs = daylight(f, day);
    if (!hrs.length) continue;
    from = from == null || +hrs[0].hour < from ? +hrs[0].hour : from;
    const max = k => Math.max(...hrs.map(h => Number(h.metrics[k]) || 0));
    const calm = hrs.reduce((a, h) => (h.metrics.avgWindKn + h.metrics.avgWaveM * 8) < (a.metrics.avgWindKn + a.metrics.avgWaveM * 8) ? h : a);
    if (st[b.key]) rated.push([b.name.replace(/ Bank$/, ''), st[b.key]]);
    out.push(`<li><b>${esc(b.name)}${st[b.key] ? ` (${WORD[st[b.key]] || 'see forecast'})` : ''}:</b> wind up to ${Math.round(max('avgWindKn'))} kt, gusts ${Math.round(max('peakGustKn'))} kt, seas up to ${ft(max('avgWaveM'))} ft. Calmest around ${h12(calm.hour)}.</li>`);
    if (f.generated_at && (!newest || f.generated_at > newest)) newest = f.generated_at;
  }
  const when = `${day === today ? 'Today' : 'Tomorrow'} (${dayName(day)}), ${h12(from ?? 6)}–5 PM`;
  // One-line summary: how many banks are good, which need care, which are rough.
  const pick = s => rated.filter(r => s.includes(r[1])).map(r => r[0]);
  const good = pick(['GREEN']), care = pick(['YELLOW', 'AMBER']), rough = pick(['RED']);
  const list = xs => xs.length < 3 ? xs.join(' and ') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
  const lead = rated.length ? (good.length ? `Good at ${good.length} of ${rated.length} banks` : `No bank rated good`) + (care.length ? `; take care at ${list(care)}` : '') + (rough.length ? `; rough at ${list(rough)}` : '') + '.' : '';
  return {html: out.join(''), newest, when, lead};
}

async function summary() {
  const {html: banks, newest, when, lead} = await bankLines();
  const seven = await readJson('instagram/generated/seven-day-manifest.json');
  const days = (seven && seven.days || []).filter(d => d.date >= todayJM()).slice(0, 7)
    .map(d => `${dayName(d.date)}: comfort ${esc(d.comfort)}${d.category === 'extended' ? ' (extended outlook)' : ''}`);
  if (!banks && !days.length) return '';
  // A visible section of its own (it stays when the live outlook loads), below the bank details.
  let h = '<section class="section seo-words" id="in-words" aria-labelledby="in-words-h"><div class="section-intro">' +
    '<p class="eyebrow teal">IN WORDS</p><h2 id="in-words-h">Jamaica marine weather today</h2>';
  if (banks) h += `<p><b>${esc(when)}:</b> ${esc(lead)} Wind and seas at Jamaica’s fishing banks:</p><ul>${banks}</ul>`;
  if (days.length) h += `<p><b>7-day marine outlook:</b> ${days.join(' · ')}.</p>`;
  h += `<p class="seo-note">${newest ? 'Updated ' + esc(new Intl.DateTimeFormat('en-GB', {timeZone: TZ, dateStyle: 'medium', timeStyle: 'short'}).format(new Date(newest))) + ' (Jamaica time). ' : ''}Forecast guidance only, not for navigation; check <a href="https://metservice.gov.jm/" rel="noopener">official marine advisories</a>. Choose a bank above for its hour-by-hour forecast.</p></div></section>`;
  return h;
}

const PAGES = [
  ['index.html', '', 'Marine Weather Jamaica: sea conditions for Jamaica’s fishing banks', 'Jamaica marine weather for fishing banks: wind, seas, wave period, currents, tides and a 7-day outlook for California Bank, Mackerel (Bowditch), Grappler, Formigas, Morant Cays and more. Updated three times a day.', 'hourly'],
  ['how-to-read.html', 'how-to-read.html', 'How to read the Marine Weather Jamaica forecast', null, 'monthly'],
  ['privacy.html', 'privacy.html', 'Privacy – Marine Weather Jamaica', null, 'yearly'],
  ['credits.html', 'credits.html', 'Credits – Marine Weather Jamaica', null, 'yearly'],
];

export async function seo() {
  const now = new Date().toISOString();
  const org = {'@type': 'Organization', '@id': 'https://islandsoutside.com/#org', name: 'One Caribbean We Outside', url: 'https://islandsoutside.com/'};
  for (const [file, path, title, desc, ] of PAGES) {
    let html; try { html = await readFile(join(OUT, file), 'utf8'); } catch { continue; }
    if (html.includes('rel="canonical"')) continue;
    const url = SITE + path;
    const d = desc || (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || title;
    const ld = {'@context': 'https://schema.org', '@graph': [org,
      {'@type': 'WebSite', '@id': SITE + '#site', name: 'Marine Weather Jamaica', url: SITE, publisher: {'@id': org['@id']}, inLanguage: 'en'},
      {'@type': 'WebPage', '@id': url, url, name: title, description: d, isPartOf: {'@id': SITE + '#site'}, dateModified: now,
        about: {'@type': 'Place', name: 'Jamaica coastal waters and fishing banks'}}]};
    const tags = [`<link rel="canonical" href="${url}">`,
      `<meta property="og:type" content="website">`, `<meta property="og:site_name" content="Marine Weather Jamaica">`,
      `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(d)}">`, `<meta property="og:url" content="${url}">`,
      `<meta property="og:image" content="${SITE}assets/share-card.png">`, `<meta property="og:image:width" content="1200">`, `<meta property="og:image:height" content="630">`,
      `<meta property="og:image:alt" content="Marine Weather Jamaica: sea conditions for Jamaica’s fishing banks, with phone screens of the forecast.">`,
      `<meta name="twitter:card" content="summary_large_image">`, `<meta name="twitter:image" content="${SITE}assets/share-card.png">`,
      `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`].join('\n');
    html = html.replace('</head>', tags + '\n</head>');
    if (file === 'index.html') {
      const s = await summary();
      if (s) html = html.replace('\n<div id="marine-shared-footer"></div>', '\n' + s + '\n<div id="marine-shared-footer"></div>');
    }
    await writeFile(join(OUT, file), html);
  }
  await writeFile(join(OUT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    PAGES.map(([, path, , , freq]) => `  <url><loc>${SITE + path}</loc><lastmod>${now}</lastmod><changefreq>${freq}</changefreq></url>`).join('\n') + '\n</urlset>\n');
  await writeFile(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /preview/\nDisallow: /pilot/\n\nSitemap: ${SITE}sitemap.xml\n`);
  console.log('SEO: tags, forecast text, sitemap.xml and robots.txt written');
}
