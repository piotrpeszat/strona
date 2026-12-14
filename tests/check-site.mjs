// Kontrola wygenerowanej strony w dist/: npm run check (po npm run build)
// - każdy link wewnętrzny, obraz, srcset, CSS, font i favicon wskazuje na istniejący plik,
// - brak znaczników <script>, atrybutów on* i adresów javascript:/data: (poza CSS kursora),
// - linki otwierane w nowej karcie mają rel="noopener noreferrer",
// - każda strona ma tytuł, język, viewport i Content-Security-Policy.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Parser } from 'htmlparser2';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const problems = [];
let pages = 0, links = 0, assets = 0, external = new Set();

function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])); }
const htmlFiles = walk(DIST).filter((f) => f.endsWith('.html'));

function resolveLocal(fromFile, url, isNav) {
  const clean = decodeURIComponent(url.split(/[?#]/)[0]);
  if (!clean) return true;
  let target = path.resolve(path.dirname(fromFile), clean);
  if (!target.startsWith(DIST)) return false;
  if (isNav && (clean.endsWith('/') || clean === '.' || clean === './')) target = path.join(target, 'index.html');
  return fs.existsSync(target) && fs.statSync(target).isFile();
}

for (const file of htmlFiles) {
  const rel = path.relative(DIST, file);
  if (rel === '404.html') continue; // używa adresów bezwzględnych (BASE_PATH) — sprawdzana osobno niżej
  pages++;
  const html = fs.readFileSync(file, 'utf8');
  let title = '', inTitle = false, hasCsp = false, hasViewport = false, lang = '';
  const p = new Parser({
    onopentag(name, a) {
      if (name === 'html') lang = a.lang || '';
      if (name === 'title') inTitle = true;
      if (name === 'script') problems.push(`${rel}: znacznik <script>`);
      if (name === 'meta' && /content-security-policy/i.test(a['http-equiv'] || '')) hasCsp = /script-src 'none'/.test(a.content || '');
      if (name === 'meta' && a.name === 'viewport') hasViewport = true;
      for (const [k, v] of Object.entries(a)) {
        if (/^on/i.test(k)) problems.push(`${rel}: atrybut ${k}`);
        if (/^\s*(javascript|vbscript|data):/i.test(v) && k !== 'content') problems.push(`${rel}: niebezpieczny adres w ${k}`);
      }
      const check = (url, kind) => {
        if (!url || url.startsWith('#')) return;
        if (/^(mailto|tel):/i.test(url)) return;
        if (/^https?:/i.test(url)) { external.add(url); return; }
        if (url.startsWith('/')) { problems.push(`${rel}: adres bezwzględny ${url} (psuje się pod github.io/REPO/)`); return; }
        kind === 'nav' ? links++ : assets++;
        if (!resolveLocal(file, url, kind === 'nav')) problems.push(`${rel}: nie istnieje ${url}`);
      };
      if (name === 'a') {
        check(a.href, 'nav');
        if (a.target === '_blank' && !/\bnoopener\b/.test(a.rel || '') ) problems.push(`${rel}: link ${a.href} bez rel=noopener`);
        if (a.target === '_blank' && !/\bnoreferrer\b/.test(a.rel || '')) problems.push(`${rel}: link ${a.href} bez rel=noreferrer`);
        if (/^https?:/i.test(a.href || '') && a.target !== '_blank') problems.push(`${rel}: link zewnętrzny ${a.href} bez target=_blank`);
      }
      if (name === 'img') {
        check(a.src, 'asset');
        if (!a.src) problems.push(`${rel}: obraz bez src`);
        if (a.alt === undefined) problems.push(`${rel}: obraz bez atrybutu alt`);
        for (const c of (a.srcset || '').split(',').map((s) => s.trim().split(/\s+/)[0]).filter(Boolean)) check(c, 'asset');
      }
      if (name === 'link') check(a.href, 'asset');
    },
    ontext(t) { if (inTitle) title += t; },
    onclosetag(n) { if (n === 'title') inTitle = false; },
  }, { decodeEntities: true });
  p.write(html); p.end();
  if (!title.trim()) problems.push(`${rel}: brak <title>`);
  if (!lang) problems.push(`${rel}: brak atrybutu lang`);
  if (!hasViewport) problems.push(`${rel}: brak meta viewport`);
  if (!hasCsp) problems.push(`${rel}: brak Content-Security-Policy ze script-src 'none'`);
}

// CSS: fonty i grafiki muszą istnieć i być względne
const css = fs.readFileSync(path.join(DIST, 'style.css'), 'utf8');
for (const m of css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) {
  const u = m[2];
  if (u.startsWith('data:image/svg+xml')) continue;
  if (u.startsWith('/') || /^https?:/.test(u)) { problems.push(`style.css: adres ${u} powinien być względny`); continue; }
  assets++;
  if (!fs.existsSync(path.join(DIST, u))) problems.push(`style.css: nie istnieje ${u}`);
}

// 404.html: adresy muszą zaczynać się od BASE_PATH/
const nf = fs.readFileSync(path.join(DIST, '404.html'), 'utf8');
// adres bazowy odczytany z samej strony 404 (link do style.css), więc kontrola nie zależy od zmiennych środowiska
const cssHref = (/<link rel="stylesheet" href="([^"]*?)style\.css/.exec(nf) || [])[1];
const base = cssHref && cssHref.startsWith('/') ? cssHref : (process.env.BASE_PATH || '').replace(/\/+$/, '') + '/';
for (const m of nf.matchAll(/(?:href|src)="([^"]+)"/g)) {
  const u = m[1];
  if (/^(https?:|mailto:|tel:|#)/.test(u)) continue;
  if (!u.startsWith(base)) { problems.push(`404.html: adres ${u} nie zaczyna się od ${base}`); continue; }
  if (!fs.existsSync(path.join(DIST, decodeURIComponent(u.slice(base.length).split(/[?#]/)[0]), u.endsWith('/') ? 'index.html' : ''))) problems.push(`404.html: nie istnieje ${u}`);
}

console.log(`Sprawdzono ${pages} stron, ${links} linków wewnętrznych, ${assets} odwołań do plików, ${external.size} unikalnych linków zewnętrznych.`);
if (problems.length) {
  console.error(`\n${problems.length} problem(ów):`);
  for (const pr of [...new Set(problems)].slice(0, 100)) console.error(' - ' + pr);
  process.exit(1);
}
console.log('Bez problemów.');
