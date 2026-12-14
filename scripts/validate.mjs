// Sprawdza treści w content/ bez budowania strony: npm run validate
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../lib/content.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = loadContent(ROOT);
for (const w of C.warnings) console.warn('Uwaga: ' + w);
for (const e of C.errors) console.error('Błąd: ' + e);
console.log(`\n${C.works.length} utworów, ${C.events.length} wydarzeń, ${C.bio.downloads.length} plików do pobrania, ${C.site.socials.length} linków społecznościowych.`);
console.log(C.errors.length ? `${C.errors.length} błąd(ów) — strona nie zostanie opublikowana, dopóki ich nie poprawisz.` : 'Treści są poprawne.');
process.exit(C.errors.length ? 1 : 0);
