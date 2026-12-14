// Testy walidacji treści na sztucznych danych (prawdziwe pliki w content/ nie są zmieniane): npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadContent } from '../lib/content.mjs';

function fixture(mut = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-'));
  for (const d of ['content/works', 'content/events', 'public/images', 'public/files']) fs.mkdirSync(path.join(dir, d), { recursive: true });
  fs.writeFileSync(path.join(dir, 'public/images/a.jpg'), 'x');
  const site = { name: 'P', email: 'a@b.pl', socials: [{ label: 'IG', url: 'https://instagram.com/x' }], portrait: '/images/a.jpg', ...mut.site };
  const work = { title: 'T', year: '2027', date: '2027-01-02', cover: '/images/a.jpg', links: [{ label: 'Score', url: 'https://x.com/s.pdf' }], ...mut.work };
  const events = mut.events ?? { year: 2027, events: [{ date: '2027-03-04', title: 'E', place: 'K' }] };
  const bio = { lead: 'L', body: '<p>b</p>', downloads: [{ label: 'Bio', file: '/files/missing.pdf' }], ...mut.bio };
  fs.writeFileSync(path.join(dir, 'content/site.json'), JSON.stringify(site));
  fs.writeFileSync(path.join(dir, 'content/works/t.json'), mut.rawWork ?? JSON.stringify(work));
  fs.writeFileSync(path.join(dir, 'content/events/2027.json'), JSON.stringify(events));
  fs.writeFileSync(path.join(dir, 'content/bio.json'), JSON.stringify(bio));
  return dir;
}

test('poprawne dane przechodzą', () => {
  const c = loadContent(fixture());
  assert.deepEqual(c.errors, []);
  assert.equal(c.works[0].links.length, 1);
  assert.equal(c.bio.downloads.length, 0, 'brakujący plik do pobrania jest pomijany');
  assert.ok(c.warnings.some((w) => w.includes('missing.pdf')));
});

test('niebezpieczny adres zatrzymuje budowanie', () => {
  assert.ok(loadContent(fixture({ site: { socials: [{ label: 'X', url: 'javascript:alert(1)' }] } })).errors.length);
  assert.ok(loadContent(fixture({ work: { links: [{ label: 'S', url: 'data:text/html,x' }] } })).errors.length);
  assert.ok(loadContent(fixture({ work: { cover: 'javascript:x' } })).errors.length);
  assert.ok(loadContent(fixture({ bio: { downloads: [{ label: 'B', url: '//evil.example/x' }] } })).errors.length);
});

test('błędne daty i uszkodzony JSON są wykrywane', () => {
  assert.ok(loadContent(fixture({ work: { date: '2027-02-30' } })).errors.length);
  assert.ok(loadContent(fixture({ events: { year: 2027, events: [{ date: '04.03.2027', title: 'E' }] } })).errors.length);
  assert.ok(loadContent(fixture({ rawWork: '{"title": "T",' })).errors.length);
  assert.ok(loadContent(fixture({ site: { email: 'zly-adres' } })).errors.length);
});

test('brakujące zdjęcie to ostrzeżenie, nie błąd', () => {
  const c = loadContent(fixture({ work: { cover: '/images/nie-ma.jpg' } }));
  assert.deepEqual(c.errors, []);
  assert.equal(c.works[0].cover, '');
});

test('nowy rok wydarzeń i data spoza roku pliku', () => {
  const c = loadContent(fixture({ events: { year: 2027, events: [{ date: '2028-01-05', title: 'E' }] } }));
  assert.deepEqual(c.errors, []);
  assert.ok(c.warnings.some((w) => w.includes('nie pasuje do roku')));
});

test('nazwa pliku z polskimi znakami daje poprawny adres podstrony', async () => {
  const { slugify } = await import('../lib/content.mjs');
  assert.equal(slugify('Słownik Dźwięków Wyobrażonych — Wielozmysł'), 'slownik-dzwiekow-wyobrazonych-wielozmysl');
  assert.equal(slugify('#3 Grocery Store Music'), '3-grocery-store-music');
});
