// Generator strony piotrpeszat.com
// Czyta treści z folderu content/ (edytowane w Pages CMS), sprawdza je i tworzy gotową stronę w folderze dist/.
// Uruchomienie: npm ci && npm run build
//
// Ścieżki: każda podstrona używa adresów względnych (np. ../../style.css), dzięki czemu ta sama
// strona działa pod https://piotrpeszat.com/ i pod tymczasowym https://LOGIN.github.io/REPOZYTORIUM/.
// Wyjątkiem jest 404.html (GitHub Pages pokazuje ją pod dowolnym adresem) — ona używa BASE_PATH,
// który workflow GitHub Actions odczytuje automatycznie z ustawień GitHub Pages.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nunjucks from 'nunjucks';
import { loadContent } from './lib/content.mjs';
import { sanitizeRich, localHref } from './lib/security.mjs';
import { makeImageSet } from './lib/images.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'dist');
const CACHE = path.join(ROOT, '.cache', 'img');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const NAVY = '#1424D6';

let BASE_PATH = String(process.env.BASE_PATH || '').replace(/\/+$/, '');
if (BASE_PATH && !/^(\/[A-Za-z0-9._~-]+)+$/.test(BASE_PATH)) { console.error(`Nieprawidłowy BASE_PATH: ${BASE_PATH}`); process.exit(1); }

// ---------- 1. walidacja ----------
const C = loadContent(ROOT);
for (const w of C.warnings) console.warn('Uwaga: ' + w);
if (C.errors.length) {
  console.error(`\nBudowanie przerwane — ${C.errors.length} błąd(ów) w treści. Opublikowana strona pozostaje bez zmian.\n`);
  for (const e of C.errors) console.error('Błąd: ' + e);
  process.exit(1);
}

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Pole rich-text: HTML z panelu albo zwykły tekst / prosty Markdown → zawsze przez sanitizację.
function richText(s, root) {
  s = String(s ?? '').trim();
  if (!s) return '';
  if (!/^<\w/.test(s)) {
    s = s.split(/\n\s*\n/).map((para) => {
      let h = esc(para.trim()).replace(/\n/g, '<br>');
      h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>');
      h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
      return '<p>' + h + '</p>';
    }).join('');
  }
  return sanitizeRich(s, root);
}
function fmtEventDate(e) {
  if (e.dateText) return e.dateText;
  const a = e.d, b = e.de;
  if (!b || b.key === a.key) return `${a.d} ${MONTHS[a.m - 1]}`;
  if (b.m === a.m && b.y === a.y) return `${a.d}–${b.d} ${MONTHS[a.m - 1]}`;
  return `${a.d} ${MONTHS[a.m - 1]}–${b.d} ${MONTHS[b.m - 1]}`;
}
function rnd(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return function () { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function bars(seed, n) {
  const r = rnd(seed); const out = [];
  for (let k = 0; k < n; k++) {
    const h = r() < 0.3 ? 3 + Math.floor(r() * 6) : 10 + Math.floor(r() * 60);
    const a = Math.floor(r() * (100 - h));
    out.push({ a, h, z: 100 - h - a, c: r() < 0.08 ? NAVY : '#000000' });
  }
  return out;
}
function pixels(seed, n0, step, sizes, maxL) {
  const r = rnd(seed + '#px'); const ox = 6 + Math.floor(r() * 58), oy = 10 + Math.floor(r() * 45);
  const n = n0 + Math.floor(r() * 8); const out = [];
  for (let k = 0; k < n; k++) out.push({ l: Math.min(maxL, ox + Math.floor(r() * (step === 4.5 ? 7 : 8)) * step), t: Math.min(88, oy + Math.floor(r() * 6) * 7.5), s: sizes[Math.floor(r() * 6)] });
  return out;
}
const prime = (d) => String(d || '').replace(/''|"|′′/g, '″').replace(/'/g, '′');

// ---------- 2. przygotowanie katalogu i obrazów ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(CACHE, { recursive: true });
fs.cpSync(path.join(ROOT, 'public'), OUT, { recursive: true, filter: (src) => !path.basename(src).startsWith('.') });
fs.copyFileSync(path.join(ROOT, 'src/style.css'), path.join(OUT, 'style.css'));

const imgCache = new Map();
async function imageSet(url) {
  if (!url) return null;
  if (!imgCache.has(url)) {
    try {
      const s = await makeImageSet(ROOT, OUT, url, CACHE);
      if (s?.warn) console.warn('Uwaga: ' + s.warn);
      imgCache.set(url, s);
    } catch (e) {
      console.warn(`Uwaga: optymalizacja obrazu ${url} nie powiodła się (${e.message}) — używam oryginału`);
      imgCache.set(url, { src: url.replace(/^\/+/, ''), srcset: '' });
    }
  }
  return imgCache.get(url);
}
// obraz z adresami względnymi wobec podstrony
function img(set, root) {
  if (!set) return { src: '', srcset: '' };
  if (set.external) return { src: set.src, srcset: '' };
  const pre = (p) => root + p.split('/').map(encodeURIComponent).join('/');
  return { src: pre(set.src), srcset: Array.isArray(set.srcset) ? set.srcset.map((s) => { const [p, w] = s.split(' '); return pre(p) + ' ' + w; }).join(', ') : '' };
}

// ---------- 3. dane do szablonu ----------
const visible = C.works.filter((w) => !w.hidden)
  .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || a.title.localeCompare(b.title));
const N = visible.length;
const works = [];
for (const [i, w] of visible.entries()) {
  works.push({
    slug: w.slug, path: `works/${w.slug}/`, num: 'P.' + String(i + 1).padStart(3, '0'), title: w.title, year: w.year,
    dur: prime(w.duration), inst: w.instrumentation, sub: w.subtitle, hasSub: !!w.subtitle,
    imgSet: await imageSet(w.cover), cover: w.cover, hasImg: !!w.cover, noImg: !w.cover,
    descriptionRaw: w.description, links: w.links, hasLinks: w.links.length > 0,
    bars: bars(w.title, 26), px: pixels(w.title, 7, 4.5, [8, 8, 12, 12, 18, 26], 92),
  });
}
const yearMap = new Map();
for (const e of C.events) {
  const y = String(e.d.y);
  if (!yearMap.has(y)) yearMap.set(y, []);
  yearMap.get(y).push(e);
}
const years = [...yearMap.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([year, evs]) => ({
  year,
  events: evs.sort((a, b) => b.d.key.localeCompare(a.d.key) || a.idx - b.idx)
    .map((e) => ({ d: fmtEventDate(e), pre: e.before, t: e.title, post: e.after, place: e.place })),
}));
const sitePortrait = await imageSet(C.site.portrait || C.bio.portrait);
const bioPortrait = await imageSet(C.bio.portrait);

const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(path.join(ROOT, 'src')), { autoescape: true, throwOnUndefined: false });
const tabs = [['works', 'Works'], ['bio', 'Bio'], ['events', 'Events'], ['contact', 'Contact']];
const WORD = { works: 'WORKS', bio: 'BIO', events: 'EVENTS', contact: 'CONTACT' };
const buildId = Date.now().toString(36);
const origin = C.site.domain ? 'https://' + C.site.domain : '';

function vals(tab, wi, root, pagePath) {
  const href = (p) => (p.startsWith('/') ? localHref(p, root) : p);
  const linkOut = (l) => ({ ...l, url: l.external ? l.url : href(l.url) });
  const W = works.map((w) => ({ ...w, href: root + w.path, img: img(w.imgSet, root) }));
  const cw = W[wi] || W[0];
  const secWord = WORD[tab] || cw.num;
  const cur = {
    ...cw, description: richText(cw.descriptionRaw, root), links: cw.links.map(linkOut),
    bars: bars(cw.title, 64), px: pixels(cw.title, 10, 2.5, [10, 10, 16, 16, 24, 36], 94),
    prevHref: W[(wi - 1 + N) % N].href, nextHref: W[(wi + 1) % N].href,
  };
  const title = tab === 'home' ? `${C.site.name} — ${C.site.tagline}`
    : tab === 'work' ? `${cw.title} — ${C.site.name}` : `${tabs.find((t) => t[0] === tab)?.[1] || ''} — ${C.site.name}`;
  return {
    root, buildId, pageTitle: title,
    canonical: origin && pagePath !== null ? origin + '/' + pagePath : '',
    ogImage: origin && tab === 'work' && cw.cover && !/^https?:/.test(cw.cover) ? origin + localHref(cw.cover, '/') : '',
    site: { ...C.site, phoneHref: C.site.phone.replace(/[^\d+]/g, ''), portrait: img(sitePortrait, root), socials: C.site.socials.map(linkOut) },
    bio: {
      lead: C.bio.lead, body: richText(C.bio.body, root), portrait: img(bioPortrait, root), credit: C.bio.credit,
      downloads: C.bio.downloads.map((d, i) => {
        const h = d.external ? d.url || d.href : href(d.href);
        const ext = (d.href.split(/[?#]/)[0].split('.').pop() || '').toUpperCase();
        return { no: String(i + 1).padStart(2, '0'), label: d.label, href: h, external: d.external, kind: d.type || (!d.external && ext.length <= 4 ? ext : 'LINK') };
      }),
    },
    works: W, years, cur,
    nav: tabs.map((t, idx) => ({ label: t[1], href: root + t[0] + '/', no: '(0' + (idx + 1) + ')', act: t[0] === tab || (tab === 'work' && t[0] === 'works') ? NAVY : 'currentColor' })),
    cols: [0, 1, 2, 3, 4].map((k) => ({ left: k * 20, op: 0 })),
    thumbGlitch: C.site.thumbGlitch, homeGlitch: false,
    secWord, secSize: Math.min(170, Math.floor(540 / (secWord.length * 0.7))),
    notHome: tab !== 'home', nw: String(N),
    idx: W.slice(0, C.site.latest).map((w) => ({ n: w.num, t: w.title, y: w.year, href: w.href })),
    isHome: tab === 'home', isWorks: tab === 'works', isWork: tab === 'work', isBio: tab === 'bio', isEvents: tab === 'events', isContact: tab === 'contact',
    ovr: 'rgba(20, 36, 214, 0.75)',
  };
}
function write(rel, html) {
  const p = path.join(OUT, rel, 'index.html');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, html);
}

// ---------- 4. generowanie ----------
write('', env.render('page.njk', vals('home', 0, './', '')));
for (const t of ['works', 'bio', 'events', 'contact']) write(t, env.render('page.njk', vals(t, 0, '../', t + '/')));
works.forEach((w, i) => write(w.path, env.render('page.njk', vals('work', i, '../../', w.path))));
fs.writeFileSync(path.join(OUT, '404.html'), env.render('page.njk', { ...vals('works', 0, BASE_PATH + '/', null), pageTitle: `Not found — ${C.site.name}` }));
const urls = ['', 'works/', 'bio/', 'events/', 'contact/', ...works.map((w) => w.path)];
if (origin) {
  fs.writeFileSync(path.join(OUT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map((u) => `<url><loc>${origin}/${u}</loc></url>`).join('\n') + '\n</urlset>\n');
  fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
}
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

console.log(`Gotowe: ${N} utworów, ${C.events.length} wydarzeń w ${years.length} latach, ${C.bio.downloads.length} plików do pobrania, ${imgCache.size} obrazów zoptymalizowanych${BASE_PATH ? ', BASE_PATH=' + BASE_PATH : ''}.`);
