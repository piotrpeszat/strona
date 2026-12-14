# Raport z przeglądu technicznego — piotrpeszat.com
Data: 14 grudnia 2026. Zakres: kod generatora, szablon, konfiguracja Pages CMS, publikacja GitHub Pages, obrazy, testy.
Treść portfolio, biogramu i wydarzeń nie została zmieniona: sumy kontrolne wszystkich 93 plików w `content/` są identyczne przed i po przeglądzie.
Strona nie została opublikowana i nie wykonano żadnych operacji na koncie GitHub.

## Podsumowanie

| Obszar | Stan przed | Stan po |
|---|---|---|
| HTML z pól rich-text | wstawiany bez filtrowania (`| safe`) | sanitize-html, lista dozwolonych znaczników i atrybutów |
| Adresy (linki, social, pliki, obrazy) | bez kontroli | dozwolone tylko https/http/mailto/tel i pliki repozytorium; `javascript:`/`data:` zatrzymują publikację |
| Linki zewnętrzne | `rel="noopener"` | `rel="noopener noreferrer"`, wymuszone także w treści z panelu |
| Skrypty na stronie | brak, bez blokady | brak + Content-Security-Policy `script-src 'none'` |
| Ścieżki | bezwzględne `/…` — nie działały pod github.io/REPO/ | względne na każdej podstronie; 404.html z `BASE_PATH` |
| Workflow | akcje po tagach (`@v4`), Node 20 (koniec wsparcia: kwiecień 2026), brak kontroli | akcje przypięte do SHA, Node 24, walidacja + testy + kontrola przed publikacją, minimalne uprawnienia |
| Walidacja danych | brak | `npm run validate`, błędy po polsku z nazwą pliku i pola |
| Obrazy | oryginały JPEG (strona Works: 4,9 MB) | WebP 480/960/1600 px + `srcset` (Works: 2,4 MB łącznie, 354 KB przy otwarciu na telefonie) |
| Testy | brak | 13 testów jednostkowych + kontrola wygenerowanych plików + testy w przeglądarce |

## Wprowadzone zmiany

### 1. Bezpieczeństwo
- `lib/security.mjs`, funkcja `sanitizeRich()`:
  - **Dozwolone znaczniki:** `p br strong b em i u s sup sub a ul ol li blockquote h3 h4`.
  - **Dozwolone atrybuty:** wyłącznie `href` i `title` w linkach.
  - **Usuwane:** `script`, `style`, `iframe`, `object`, `embed`, `form` i `svg` razem z treścią, a także wszystkie atrybuty `on*`, `style`, `class` i `id`.
  - **Adresy w linkach:** schematy inne niż http(s)/mailto/tel są usuwane, podobnie adresy `//host` oraz zakodowane obejścia, np. `java&#x09;script:`.
- Linki zewnętrzne w treści zawsze dostają `target="_blank" rel="noopener noreferrer"`. Wartości wpisane przez redaktora (np. `rel="opener"`) są nadpisywane.
- Funkcja `checkUrl()` sprawdza każdy adres z pól tekstowych:
  - odrzuca znaki sterujące, `//host`, `..` w ścieżkach i hosty bez domeny (np. `https://localhost`);
  - adres `http://` przechodzi, ale z ostrzeżeniem.
- `<meta http-equiv="Content-Security-Policy">` (GitHub Pages nie pozwala ustawiać nagłówków HTTP, więc jedyną opcją jest znacznik meta) z ustawieniami:
  - `script-src 'none'`, `object-src 'none'`, `frame-src 'none'`, `form-action 'none'`, `base-uri 'self'`;
  - `img-src 'self' data:`, bo `data:` jest potrzebne dla kursora-glitcha w CSS.
- `<meta name="referrer" content="strict-origin-when-cross-origin">`.
- W repozytorium nie ma kluczy ani haseł. Przeszukałem je pod kątem typowych wzorców (`token`, `secret`, `ghp_`, `sk-`, kluczy prywatnych): brak trafień poza testami.
- Workflow używa tylko wbudowanego `GITHUB_TOKEN` z minimalnymi uprawnieniami:
  - **build:** `contents: read`, `pages: read`;
  - **deploy:** `pages: write`, `id-token: write`;
  - `checkout` z `persist-credentials: false`, `npm ci --ignore-scripts`.

### 2. Ścieżki
- Każda podstrona dostaje prefiks względny:
  - `./` dla strony głównej;
  - `../` dla /works/, /bio/, /events/ i /contact/;
  - `../../` dla stron utworów.
- Prefiks dotyczy CSS, fontów (`url(fonts/…)` w style.css), favicon, obrazów, `srcset`, plików do pobrania i nawigacji.
- Adresy wpisywane w panelu (`/images/…`, `/files/…`, linki `/…` w opisach) są przeliczane na względne podczas budowania.
- `404.html` (GitHub Pages pokazuje ją pod dowolnym adresem) używa adresów bezwzględnych z `BASE_PATH`. Workflow odczytuje ten parametr automatycznie z `actions/configure-pages`: pod github.io to `/piotrpeszat.com`, pod własną domeną jest pusty.
- Usunąłem generowanie pliku `CNAME`: przy publikacji przez GitHub Actions jest on ignorowany, a domenę ustawia się w Settings → Pages. Doszły `robots.txt`, `<link rel="canonical">` i `.nojekyll`.

### 3. Publikacja
- Akcje są przypięte do commitów; tagi sprawdziłem `git ls-remote`, a wejścia akcji (`action.yml`) w tych wersjach zweryfikowałem:
  - `actions/checkout` 3d3c42e5… (v7.0.1),
  - `actions/setup-node` 8fccf151… (v7.2.0),
  - `actions/configure-pages` 45bfe019… (v6.0.0),
  - `actions/upload-pages-artifact` fc324d35… (v5.0.0),
  - `actions/deploy-pages` 368f8252… (v5.0.1).
- Kolejność kroków: `npm ci` → `npm run validate` → `npm test` → `npm run build` (z BASE_PATH) → `npm run check` → upload → deploy. Błąd na dowolnym etapie zatrzymuje publikację, a poprzednia wersja strony działa dalej.
- `concurrency.cancel-in-progress: false`, żeby nie przerywać trwającej publikacji. Dodałem też limity czasu dla zadań.
- `package.json`: dokładne wersje (`nunjucks 3.2.4`, `sanitize-html 2.18.2`, `sharp 0.35.6`, dev: `htmlparser2 12.0.0`) oraz `engines.node >= 22`. Lockfile wygenerowałem od nowa (lockfileVersion 3); `npm ci` działa, wersje w package.json i package-lock.json są zgodne, a `npm audit` zgłasza 0 podatności.
- Walidacja danych (`lib/content.mjs`, `npm run validate`):
  - **Błędy** (zatrzymują budowanie): uszkodzony JSON, nieprawidłowe daty, puste wydarzenia, utwór bez tytułu, niebezpieczne lub nieprawidłowe adresy, zły e-mail/telefon/domena, kolizja adresów podstron.
  - **Ostrzeżenia:** brakujące pliki obrazów i dokumentów (element jest wtedy pomijany), daty niepasujące do roku, linki bez adresu, linki `http://`, duplikaty tytułów.

### 4. Optymalizacja
- `lib/images.mjs` (sharp) robi z każdego obrazu wersje WebP 480/960/1600 px (bez powiększania), z `srcset` i `sizes` dopasowanymi do układu. Oryginał zostaje bez zmian. Wyniki są zapamiętywane w `.cache/`; pełne budowanie trwa ok. 6 s.
- Test: zdjęcie 15 MB (4500×3000 px) zmieniło się w pliki 14 / 151 / 598 KB.
- Miniatury ładują się leniwie (`loading="lazy"`, `decoding="async"`), a obraz główny strony ma `fetchpriority="high"`. Font 900 jest wczytywany z wyprzedzeniem (`preload`).
- Pliki do pobrania:
  - lokalne mają atrybut `download` i ścieżkę względną (z poprawnym kodowaniem spacji);
  - zewnętrzne otwierają się w nowej karcie;
  - pozycja bez pliku i bez linku nie jest pokazywana.

### 5. Pages CMS (`.pages.yml`)
- Wszystkie klucze w istniejących plikach danych mają swoje pole w formularzach (sprawdzone skryptem dla 93 plików).
- Pole „Tytuł” w wydarzeniach nie jest już wymagane. Trzy istniejące wpisy (2019 ×2, 2021 ×1) mają tylko opis, więc wcześniej panel zablokowałby zapis całego roku.
- Dodane ograniczenia potwierdzone w dokumentacji Pages CMS: `maxlength` (tytuły) oraz `min`/`max` (rok 1990–2100, liczba najnowszych 1–30).
- `settings.content.merge: true`: panel nie usuwa z plików pól, których formularz nie opisuje.
- `settings.config: false`: ukrywa edytor konfiguracji w panelu. Można to cofnąć w `.pages.yml`.
- Adresy podstron są tworzone z nazwy pliku z przekształceniem polskich znaków (`Słownik…` → `slownik…`), więc nazwa pliku nadana przez panel nie zablokuje publikacji.

## Wyniki testów

| Test | Wynik |
|---|---|
| `npm ci --ignore-scripts` (czysta instalacja) | OK, zgodność z lockfile |
| `npm audit` | 0 podatności |
| `npm run validate` | OK — 0 błędów, 2 ostrzeżenia (opisane niżej) |
| `npm test` (13 testów: sanitizacja, adresy, walidacja) | 13/13 OK |
| `npm run build` (domena) | OK — 79 utworów, 283 wydarzenia, 12 lat, 80 obrazów |
| `npm run build` z `BASE_PATH=/piotrpeszat.com` | OK |
| `npm run check` (84 strony, 744 linki wewnętrzne, 740 odwołań do plików, 88 linków zewnętrznych) | 0 problemów w obu wariantach |
| Przeglądarka (Chrome): wszystkie 84 podstrony pod `/` i pod `/piotrpeszat.com/` | 0 błędów konsoli, 0 nieudanych żądań, 0 uszkodzonych obrazów, CSS i Lato załadowane na 84/84 stronach |
| Strona 404 w obu wariantach | status 404, pełne style, nawigacja prowadzi do właściwych adresów |
| Responsywność: 13 szerokości (320–2560 px) × 6 stron | brak poziomego przewijania |
| Porównanie wyglądu z wersją sprzed przeglądu (12 zrzutów, desktop i mobile) | 0,00% różnic |
| Testy negatywne na kopii projektu | `<script>`, `onerror`, `javascript:`, `style`, `onclick` usunięte z opisu; `javascript:` w social media zatrzymuje budowanie; `npm run check` wykrywa usuniętą podstronę |
| Duże zdjęcie (15 MB) + PDF + link Google Drive | zoptymalizowane; pobieranie i linki poprawne |

Waga przy otwarciu strony Works (HTML, CSS, fonty i widoczne obrazy):
- telefon 390 px @3x: 354 KB;
- desktop 1440 px @1x: 524 KB;
- desktop 1440 px @2x: 921 KB.

## Problemy i rzeczy do uzupełnienia

1. **120 linków w utworach nie ma adresu** (np. „Score”). Z Wixa przeniosłem tylko ich nazwy. Na stronie są ukryte, dopóki nie wpiszesz adresów w panelu.
2. **5 pozycji do pobrania w Bio nie ma pliku ani linku**, więc nie są pokazywane. Trzeba wgrać PDF-y lub wkleić linki.
3. **„Re-Performance” nie ma roku.** To ostrzeżenie; strona działa normalnie.
4. **Workflow i panel nie były uruchomione na prawdziwym koncie** (zgodnie z poleceniem). Wszystko poza samym GitHubem przetestowałem lokalnie. Przy pierwszej publikacji warto sprawdzić:
   - w Settings → Pages: Source = **GitHub Actions**;
   - jeśli krok „Ustawienia GitHub Pages” zgłosi brak uprawnień, w zadaniu `build` trzeba zmienić `pages: read` na `pages: write`.
5. **Walidacja formatu adresów w samym formularzu** (`pattern`) nie jest ustawiona, bo dokumentacja Pages CMS nie podaje jej składni. Błędny adres zostanie zatrzymany przy publikacji, z komunikatem w zakładce Actions.
6. **CSP w znaczniku meta nie obsługuje `frame-ancestors`**, więc nie chroni przed osadzaniem strony w ramce (clickjacking). Na GitHub Pages nie da się tego ustawić. Dla statycznego portfolio bez formularzy i logowania ryzyko jest pomijalne.
7. **Oryginalne zdjęcia też trafiają na serwer** (ok. 5 MB). Strona ich nie pobiera; służą jako `og:image` przy udostępnianiu w mediach społecznościowych i jako zapas. To nie wpływa na szybkość.
8. **`npm ls` pokazuje 3 opcjonalne pakiety jako „extraneous”** (`@img/sharp-wasm32`, `@emnapi/runtime`, `tslib`). To znane zachowanie npm z opcjonalnymi zależnościami sharp: polecenie kończy się kodem 0 i nie wpływa na działanie.
9. **Kolejność utworów wyznacza pole „Data”.** Istniejące utwory mają daty przybliżone w obrębie swojego roku (opisane wcześniej). Kolejność można poprawić w panelu.
10. **`canonical`, `sitemap.xml` i `og:image` wskazują na https://piotrpeszat.com** także wtedy, gdy strona działa tymczasowo pod github.io. To zamierzone: wyszukiwarki indeksują docelowy adres.
