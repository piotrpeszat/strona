// Automatyczna optymalizacja obrazów: z każdego wgranego zdjęcia powstają lżejsze wersje WebP
// w kilku szerokościach (strona wybiera właściwą dla ekranu). Oryginał zostaje bez zmian.
// Wyniki są zapamiętywane w .cache/img, więc kolejne budowanie jest szybkie.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const WIDTHS = [480, 960, 1600];
const QUALITY = 78;

export async function makeImageSet(ROOT, OUT, url, cacheDir) {
  // url: adres lokalny w public/ (np. /images/works/x.jpg) albo zewnętrzny https://
  if (!url) return null;
  if (/^https?:/i.test(url)) return { src: url, srcset: '', external: true };
  const rel = decodeURIComponent(url.replace(/^\/+/, '').split(/[?#]/)[0]);
  const file = path.join(ROOT, 'public', rel);
  const buf = fs.readFileSync(file);
  const hash = crypto.createHash('sha256').update(buf).update(String(QUALITY)).digest('hex').slice(0, 12);
  const base = path.basename(rel).replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60) || 'img';
  let meta;
  try { meta = await sharp(buf).metadata(); } catch {
    return { src: rel, srcset: '', warn: `nie udało się odczytać obrazu ${url} — używam oryginału` };
  }
  if (meta.format === 'svg' || meta.format === 'gif') return { src: rel, srcset: '' };
  const w0 = meta.autoOrient?.width || meta.width;
  const widths = WIDTHS.filter((w) => w < w0);
  if (!widths.length || w0 <= WIDTHS[WIDTHS.length - 1]) widths.push(Math.min(w0, WIDTHS[WIDTHS.length - 1]));
  const uniq = [...new Set(widths)].sort((a, b) => a - b);
  const files = [];
  for (const w of uniq) {
    const name = `${base}-${hash}-${w}.webp`;
    const cached = path.join(cacheDir, name);
    if (!fs.existsSync(cached)) {
      await sharp(buf).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: QUALITY, effort: 4 }).toFile(cached);
    }
    fs.mkdirSync(path.join(OUT, '_img'), { recursive: true });
    fs.copyFileSync(cached, path.join(OUT, '_img', name));
    files.push({ w, rel: `_img/${name}` });
  }
  const mid = files.find((f) => f.w >= 960) || files[files.length - 1];
  return { src: mid.rel, srcset: files.map((f) => `${f.rel} ${f.w}w`), width: w0, bytes: buf.length };
}

export { WIDTHS };
