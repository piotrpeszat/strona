// Testy sanitizacji HTML i sprawdzania adresów: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeRich, checkUrl } from '../lib/security.mjs';

const clean = (h) => sanitizeRich(h, '../../');

test('zachowuje dozwolone formatowanie', () => {
  assert.equal(clean('<p>Tekst <strong>pogrubiony</strong>, <em>kursywa</em><br>nowa linia</p>'),
    '<p>Tekst <strong>pogrubiony</strong>, <em>kursywa</em><br />nowa linia</p>');
  assert.equal(clean('<ul><li>a</li></ul>'), '<ul><li>a</li></ul>');
  assert.equal(clean('<b>x</b><i>y</i>'), '<strong>x</strong><em>y</em>');
});

test('usuwa skrypty i niebezpieczne znaczniki razem z treścią', () => {
  for (const bad of ['<script>alert(1)</script>', '<style>body{display:none}</style>', '<iframe src="https://x.com"></iframe>',
    '<object data="x"></object>', '<embed src="x">', '<form action="x"><input name="p"></form>', '<template><script>alert(1)</script></template>',
    '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript>']) {
    const out = clean(bad + '<p>ok</p>');
    assert.ok(!/script|iframe|object|embed|form|input|onerror|style/i.test(out), `${bad} → ${out}`);
    assert.ok(out.includes('<p>ok</p>'));
  }
});

test('usuwa event handlery i atrybuty style/class/id', () => {
  const out = clean('<p onclick="x()" onmouseover="y()" style="color:red" class="a" id="b">t</p><img src=x onerror="alert(1)"><svg onload="alert(1)"></svg>');
  assert.equal(out, '<p>t</p>');
});

test('blokuje niebezpieczne adresy w linkach', () => {
  for (const href of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', ' javascript:alert(1)', 'java&#x09;script:alert(1)', 'java\nscript:alert(1)',
    'jav&#97;script:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)', '//evil.example', 'file:///etc/passwd']) {
    const out = clean(`<a href="${href}">x</a>`);
    assert.ok(!/href/.test(out), `${href} → ${out}`);
  }
});

test('linki zewnętrzne dostają target=_blank i rel=noopener noreferrer (nie da się ich nadpisać)', () => {
  const out = clean('<a href="https://example.com/a" target="_self" rel="opener">x</a>');
  assert.equal(out, '<a href="https://example.com/a" target="_blank" rel="noopener noreferrer">x</a>');
});

test('linki wewnętrzne stają się względne wobec podstrony', () => {
  assert.equal(clean('<a href="/files/Bio EN.pdf">pdf</a>'), '<a href="../../files/Bio%20EN.pdf">pdf</a>');
  assert.equal(clean('<a href="mailto:a@b.pl">m</a>'), '<a href="mailto:a@b.pl">m</a>');
});

test('checkUrl: akceptuje bezpieczne, odrzuca niebezpieczne', () => {
  for (const ok of ['https://www.instagram.com/ppeszat', 'http://example.com', 'mailto:a@b.pl', 'tel:+48600000000', '/images/a.jpg', 'files/a.pdf']) assert.ok(checkUrl(ok).ok, ok);
  for (const bad of ['javascript:alert(1)', 'data:image/png;base64,AA', 'vbscript:x', '//evil.example', 'java\tscript:x', '/files/../../etc/passwd', 'https://localhost', 'file:///x', 'https://']) assert.ok(!checkUrl(bad).ok, bad);
  assert.ok(!checkUrl('mailto:a@b.pl', 'asset').ok, 'mailto nie jest obrazem');
});
