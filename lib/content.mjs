// Wczytanie i walidacja treści z folderu content/ (edytowanych w Pages CMS).
// Błąd (error) zatrzymuje budowanie — opublikowana strona pozostaje wtedy bez zmian.
// Ostrzeżenie (warning) nie zatrzymuje budowania; problematyczny element jest pomijany lub pokazywany bez niego.
import fs from 'node:fs';
import path from 'node:path';
import { checkUrl } from './security.mjs';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
export function parseDate(s) {
  const m = DATE_RE.exec(String(s ?? '').trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return { y, m: mo, d, key: m[1] + m[2] + m[3] };
}
const str = (v) => (v === undefined || v === null ? '' : String(v));
const isStr = (v) => v === undefined || v === null || typeof v === 'string' || typeof v === 'number';

export function loadContent(ROOT) {
  const errors = [], warnings = [];
  const err = (where, msg) => errors.push(`${where}: ${msg}`);
  const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
  const readJson = (rel) => {
    try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); }
    catch (e) { err(rel, e.code === 'ENOENT' ? 'brak pliku' : 'nieprawidłowy JSON (' + e.message.split('\n')[0] + ')'); return null; }
  };
  const localFile = (url) => path.join(ROOT, 'public', decodeURIComponentSafe(url.replace(/^\/+/, '').split(/[?#]/)[0]));
  // adres obrazu / pliku: musi być bezpieczny; plik lokalny musi istnieć
  const asset = (where, label, raw, { required = false } = {}) => {
    if (!str(raw).trim()) { if (required) warn(where, `brak: ${label}`); return ''; }
    const c = checkUrl(raw, 'asset');
    if (!c.ok) { err(where, `${label} — ${c.reason}: ${raw}`); return ''; }
    if (c.local && !fs.existsSync(localFile(c.url))) { warn(where, `${label} — plik nie istnieje w repozytorium: ${raw} (pomijam)`); return ''; }
    return c.url;
  };
  const link = (where, label, raw) => {
    if (!str(raw).trim()) return { url: '' };
    const c = checkUrl(raw, 'web');
    if (!c.ok) { err(where, `${label} — ${c.reason}: ${raw}`); return { url: '' }; }
    if (c.insecure) warn(where, `${label} — adres bez szyfrowania (http://), lepiej użyć https://: ${raw}`);
    return { url: c.url, external: c.external };
  };

  // ---------- site.json ----------
  const site = readJson('content/site.json') || {};
  const W = 'content/site.json';
  for (const k of ['name', 'tagline', 'email', 'phone', 'location', 'description', 'domain']) if (!isStr(site[k])) err(W, `pole „${k}” musi być tekstem`);
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(str(site.email))) err(W, `nieprawidłowy e-mail: „${str(site.email)}”`);
  if (site.phone && !/^[+\d][\d\s().-]{5,}$/.test(str(site.phone))) err(W, `nieprawidłowy numer telefonu: „${site.phone}”`);
  if (site.domain && !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(str(site.domain))) err(W, `nieprawidłowa domena (bez https:// i ukośników): „${site.domain}”`);
  let latest = site.home_latest_count === undefined || site.home_latest_count === '' ? 8 : Number(site.home_latest_count);
  if (!Number.isInteger(latest) || latest < 1 || latest > 30) { warn(W, `„ile najnowszych utworów” powinno być liczbą 1–30 — używam 8`); latest = 8; }
  if (!Array.isArray(site.socials ?? [])) err(W, '„socials” musi być listą');
  const socials = [];
  (Array.isArray(site.socials) ? site.socials : []).forEach((s, i) => {
    const where = `${W} › link społecznościowy ${i + 1}`;
    if (!s || !str(s.label).trim()) { warn(where, 'brak nazwy — pomijam'); return; }
    const l = link(where, s.label, s.url);
    if (!l.url) { if (!str(s.url).trim()) warn(where, 'brak adresu — pomijam'); return; }
    socials.push({ label: str(s.label).trim(), url: l.url, external: l.external });
  });
  const siteOut = {
    name: str(site.name).trim() || 'Piotr Peszat', tagline: str(site.tagline), description: str(site.description),
    domain: str(site.domain).trim().toLowerCase(), email: str(site.email).trim(), phone: str(site.phone).trim(),
    location: str(site.location), portrait: asset(W, 'zdjęcie na stronie głównej', site.portrait),
    socials, latest, thumbGlitch: site.thumb_glitch === true,
  };

  // ---------- works ----------
  const works = [];
  const wdir = path.join(ROOT, 'content/works');
  const titles = new Map();
  const slugs = new Map();
  let emptyLinks = 0;
  for (const f of fs.readdirSync(wdir).filter((x) => x.endsWith('.json')).sort()) {
    const where = 'content/works/' + f;
    const w = readJson(where);
    if (!w) continue;
    if (typeof w !== 'object' || Array.isArray(w)) { err(where, 'plik musi zawierać obiekt utworu'); continue; }
    const slug = slugify(f.replace(/\.json$/, ''));
    if (!slug) { err(where, 'nie da się utworzyć adresu podstrony z nazwy pliku'); continue; }
    if (slugs.has(slug)) { err(where, `adres podstrony /works/${slug}/ jest już zajęty przez ${slugs.get(slug)} — zmień nazwę pliku`); continue; }
    slugs.set(slug, where);
    for (const k of ['title', 'year', 'duration', 'instrumentation', 'subtitle', 'description', 'cover']) if (!isStr(w[k])) err(where, `pole „${k}” musi być tekstem`);
    if (!str(w.title).trim()) err(where, 'brak tytułu');
    if (!str(w.year).trim()) warn(where, 'brak roku');
    const d = parseDate(w.date);
    if (!d) err(where, `brak lub nieprawidłowa data (wymagany format RRRR-MM-DD): „${str(w.date)}”`);
    if (w.hidden !== undefined && typeof w.hidden !== 'boolean') err(where, 'pole „hidden” musi być tak/nie');
    if (!Array.isArray(w.links ?? [])) err(where, '„links” musi być listą');
    const t = str(w.title).trim().toLowerCase();
    if (t && titles.has(t)) warn(where, `ten sam tytuł co w ${titles.get(t)}`); else titles.set(t, where);
    const links = [];
    (Array.isArray(w.links) ? w.links : []).forEach((l, i) => {
      if (!l) return;
      if (!str(l.url).trim()) { emptyLinks++; return; }
      const c = link(`${where} › link ${i + 1}`, str(l.label) || 'link', l.url);
      if (c.url) links.push({ label: str(l.label).trim() || 'Link', url: c.url, external: c.external });
    });
    works.push({
      slug, title: str(w.title).trim(), year: str(w.year).trim(), dateKey: d ? d.key : '', duration: str(w.duration),
      instrumentation: str(w.instrumentation), subtitle: str(w.subtitle), cover: asset(where, 'okładka', w.cover),
      description: str(w.description), links, hidden: w.hidden === true,
    });
  }
  if (emptyLinks) warnings.push(`content/works: ${emptyLinks} link(ów) bez adresu — są ukryte na stronie, dopóki nie uzupełnisz adresu w panelu`);
  if (!works.some((w) => !w.hidden)) err('content/works', 'brak widocznych utworów');

  // ---------- events ----------
  const events = [];
  const edir = path.join(ROOT, 'content/events');
  const seenYears = new Map();
  for (const f of fs.readdirSync(edir).filter((x) => x.endsWith('.json')).sort()) {
    const where = 'content/events/' + f;
    const data = readJson(where);
    if (!data) continue;
    const list = Array.isArray(data) ? data : data.events;
    if (!Array.isArray(list)) { err(where, 'brak listy „events”'); continue; }
    const fy = Array.isArray(data) ? null : Number(data.year);
    if (!Array.isArray(data)) {
      if (!Number.isInteger(fy) || fy < 1900 || fy > 2200) err(where, `nieprawidłowy rok: „${str(data.year)}”`);
      else if (seenYears.has(fy)) warn(where, `rok ${fy} występuje też w ${seenYears.get(fy)} — wydarzenia zostaną połączone`);
      else seenYears.set(fy, where);
    }
    list.forEach((e, i) => {
      const w2 = `${where} › wydarzenie ${i + 1}${e && e.title ? ' „' + str(e.title).slice(0, 40) + '”' : ''}`;
      if (!e || typeof e !== 'object') { err(w2, 'nieprawidłowy wpis'); return; }
      for (const k of ['title', 'before', 'after', 'place', 'date_text']) if (!isStr(e[k])) err(w2, `pole „${k}” musi być tekstem`);
      if (!str(e.title).trim() && !str(e.before).trim() && !str(e.after).trim()) { err(w2, 'puste wydarzenie (brak tytułu i opisu)'); return; }
      const d = parseDate(e.date);
      if (!d) { err(w2, `brak lub nieprawidłowa data (RRRR-MM-DD): „${str(e.date)}”`); return; }
      let de = null;
      if (str(e.date_end).trim()) {
        de = parseDate(e.date_end);
        if (!de) err(w2, `nieprawidłowa data końcowa: „${str(e.date_end)}”`);
        else if (de.key < d.key) { warn(w2, 'data końcowa jest wcześniejsza niż początkowa — pomijam ją'); de = null; }
      }
      if (fy && d.y !== fy) warn(w2, `data ${e.date} nie pasuje do roku ${fy} — wydarzenie pokażę w roku ${d.y}`);
      events.push({ idx: events.length, d, de, dateText: str(e.date_text).trim(), before: str(e.before), title: str(e.title), after: str(e.after), place: str(e.place) });
    });
  }

  // ---------- bio.json ----------
  const bio = readJson('content/bio.json') || {};
  const B = 'content/bio.json';
  for (const k of ['lead', 'body', 'credit']) if (!isStr(bio[k])) err(B, `pole „${k}” musi być tekstem`);
  const downloads = [];
  (Array.isArray(bio.downloads) ? bio.downloads : []).forEach((dl, i) => {
    const where = `${B} › plik ${i + 1}${dl && dl.label ? ' „' + dl.label + '”' : ''}`;
    if (!dl || !str(dl.label).trim()) { if (dl && (dl.file || dl.url)) warn(where, 'brak nazwy — pomijam'); return; }
    let href = '', external = false;
    if (str(dl.file).trim()) href = asset(where, 'plik', dl.file);
    if (!href && str(dl.url).trim()) { const l = link(where, 'link', dl.url); href = l.url; external = !!l.external; }
    if (!href) return; // pozycja bez pliku i linku nie jest pokazywana
    downloads.push({ label: str(dl.label).trim(), href, external, type: str(dl.type).trim().toUpperCase().slice(0, 6) });
  });
  const bioOut = { lead: str(bio.lead), body: str(bio.body), portrait: asset(B, 'zdjęcie', bio.portrait), credit: str(bio.credit), downloads };

  return { site: siteOut, works, events, bio: bioOut, errors, warnings };
}
// adres podstrony z nazwy pliku: małe litery a-z, cyfry, myślniki (polskie znaki → łacińskie)
export function slugify(s) {
  return String(s).replace(/[łŁ]/g, 'l').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}
function decodeURIComponentSafe(s) { try { return decodeURIComponent(s); } catch { return s; } }
