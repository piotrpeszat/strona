// Bezpieczeństwo treści wprowadzanych w Pages CMS.
// - sanitizeRich(): czyści HTML z pól rich-text (opis utworu, biogram) — tylko bezpieczne znaczniki i atrybuty.
// - checkUrl(): sprawdza adresy z pól tekstowych (linki, social media, pliki, obrazy).
import sanitizeHtml from 'sanitize-html';

export const ALLOWED_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'sup', 'sub', 'a', 'ul', 'ol', 'li', 'blockquote', 'h3', 'h4'];
const SAFE_SCHEMES = ['http', 'https', 'mailto', 'tel'];

/**
 * Ocena adresu URL.
 * kind: 'web' (link na stronę), 'asset' (obraz/plik w repozytorium lub https), 'any'
 * Zwraca { ok, url, external, reason, insecure }.
 */
export function checkUrl(raw, kind = 'any') {
  const url = String(raw ?? '').trim();
  if (!url) return { ok: false, empty: true, url: '', reason: 'pusty adres' };
  // znaki sterujące i spacje wewnątrz schematu bywają używane do obejścia filtrów (np. "java\tscript:")
  if (/[\u0000-\u001F\u007F]/.test(url)) return { ok: false, url, reason: 'adres zawiera niedozwolone znaki sterujące' };
  if (url.startsWith('//')) return { ok: false, url, reason: 'adres zaczynający się od // jest niedozwolony — użyj pełnego https://' };
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(url);
  if (scheme) {
    const s = scheme[1].toLowerCase();
    if (!SAFE_SCHEMES.includes(s)) return { ok: false, url, reason: `niedozwolony typ adresu „${s}:”` };
    if (kind === 'asset' && !(s === 'https' || s === 'http')) return { ok: false, url, reason: 'obraz/plik musi być w repozytorium albo pod adresem https://' };
    if (s === 'http' || s === 'https') {
      try { const u = new URL(url); if (!u.hostname || !u.hostname.includes('.')) throw new Error(); } catch { return { ok: false, url, reason: 'nieprawidłowy adres internetowy' }; }
    }
    return { ok: true, url, external: s === 'http' || s === 'https', insecure: s === 'http' };
  }
  // adres w obrębie strony: /images/..., /files/..., works/...
  if (/\.\.(\/|\\|$)/.test(url)) return { ok: false, url, reason: 'adres nie może zawierać „..”' };
  if (url.includes('\\')) return { ok: false, url, reason: 'adres nie może zawierać znaku „\\”' };
  return { ok: true, url, external: false, local: true };
}

/** Zamienia adres w obrębie strony („/images/x.jpg”) na względny wobec bieżącej podstrony. */
export function localHref(url, root) {
  const clean = url.replace(/^\/+/, '');
  return root + clean.split('/').map((seg) => encodeURIComponent(decodeURIComponentSafe(seg))).join('/').replace(/%23/g, '#');
}
function decodeURIComponentSafe(s) { try { return decodeURIComponent(s); } catch { return s; } }

/** Czyści HTML z pola rich-text. root: prefiks ścieżek względnych bieżącej podstrony. */
export function sanitizeRich(html, root = '/') {
  return sanitizeHtml(String(html ?? ''), {
    allowedTags: ALLOWED_TAGS,
    // target/rel są dozwolone tylko dlatego, że transformTags (niżej) zawsze ustawia je od nowa
    allowedAttributes: { a: ['href', 'title', 'target', 'rel'] },
    allowedSchemes: SAFE_SCHEMES,
    allowedSchemesAppliedToAttributes: ['href'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    // treść znaczników script/style/textarea/iframe… jest usuwana razem ze znacznikiem (domyślne nonTextTags)
    enforceHtmlBoundary: false,
    exclusiveFilter: (frame) => frame.tag === 'a' && !frame.attribs.href && !frame.text.trim(),
    transformTags: {
      b: 'strong',
      i: 'em',
      a: (tagName, attribs) => {
        const out = {};
        if (attribs.title) out.title = attribs.title;
        const c = checkUrl(attribs.href, 'web');
        if (c.ok) {
          if (c.external) { out.href = c.url; out.target = '_blank'; out.rel = 'noopener noreferrer'; }
          else if (c.local) out.href = c.url.startsWith('/') ? localHref(c.url, root) : c.url;
          else out.href = c.url; // mailto:, tel:
        }
        return { tagName: 'a', attribs: out };
      },
    },
  }).trim();
}
