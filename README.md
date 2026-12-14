# piotrpeszat.com: strona i panel edycji

Strona jest statyczna, więc nie ma serwera ani bazy danych do utrzymania. Treści leżą w zwykłych plikach w folderze `content/`. Edytujesz je w przeglądarce przez **Pages CMS** (darmowy panel z formularzami). Po zapisaniu zmiany strona sama się przebudowuje i publikuje w ciągu ok. 1–2 minut.

```
content/works/     jeden plik na utwór
content/events/    jeden plik na rok (2026.json, 2027.json …)
content/bio.json   biogram, zdjęcie, pliki do pobrania
content/site.json  e-mail, telefon, linki społecznościowe, ustawienia
public/images/     zdjęcia i okładki
public/files/      pliki do pobrania (PDF, ZIP)
```

---

## Część 1. Jednorazowe uruchomienie (ok. 30–45 min)

### 1. Konto i repozytorium na GitHubie
1. Załóż darmowe konto na github.com.
2. Kliknij **New repository** i nadaj mu nazwę, np. `piotrpeszat.com`. Wybierz **Public**, bo darmowe GitHub Pages wymaga publicznego repozytorium.
3. W pustym repozytorium kliknij **uploading an existing file** i przeciągnij **zawartość** rozpakowanego folderu (nie sam folder), a potem kliknij **Commit changes**.
   - Folder `.github` i plik `.pages.yml` są ukryte (zaczynają się od kropki). Na Macu pokażesz je skrótem **Cmd + Shift + .** w Finderze. Bez nich nie zadziała publikacja ani panel.

### 2. Publikacja (GitHub Pages)
1. W repozytorium wejdź w **Settings → Pages**.
2. W polu **Source** wybierz **GitHub Actions**.
3. W zakładce **Actions** poczekaj, aż „Publikacja strony” zmieni kolor na zielony (ok. 1–2 min). Strona działa wtedy pod tymczasowym adresem `https://TWOJ-LOGIN.github.io/piotrpeszat.com/`, z pełnym wyglądem i działającymi linkami. Po podłączeniu domeny (krok 4) będzie też pod piotrpeszat.com, bez żadnych zmian w plikach.

### 3. Panel edycji (Pages CMS)
1. Wejdź na **app.pagescms.org** i zaloguj się kontem GitHub.
2. Zezwól aplikacji na dostęp do repozytorium `piotrpeszat.com`.
3. Wybierz repozytorium. Po lewej zobaczysz sekcje: **Works**, **Events**, **Bio**, **Contact**, a także **Obrazy** i **Pliki do pobrania**.

### 4. Domena piotrpeszat.com
1. W GitHubie, w **Settings → Pages → Custom domain**, wpisz `piotrpeszat.com` i zapisz.
2. U operatora domeny (lub w Cloudflare, jeśli tam przeniesiesz domenę) ustaw rekordy DNS zgodnie z instrukcją, którą GitHub pokaże w tym miejscu. Są to rekordy A dla `piotrpeszat.com` i rekord CNAME dla `www`.
3. Gdy GitHub potwierdzi domenę, zaznacz **Enforce HTTPS**.
4. Dopiero teraz wyłącz stronę na Wixie. Domenę możesz najpierw przenieść z Wixa do innego rejestratora.

---

## Część 2. Codzienna edycja

Każdy formularz kończysz przyciskiem **Save**. Po ok. 1–2 minutach zmiana jest widoczna na stronie (może być potrzebne odświeżenie przeglądarki).

### Nowy utwór
**Works → Add an entry**, a potem wypełnij:
- **Tytuł**, **Rok**.
- **Data**, która ustala kolejność. Najnowsza data oznacza pozycję P.001 i miejsce na liście na stronie głównej.
- **Czas trwania**, **Obsada / media**, **Okładka** (wgraj obraz), **Opis**.
- **Linki**: kliknij „Add”, wpisz nazwę przycisku (np. Score) i pełny adres https://….

Numeracja P.001, P.002…, lista 8 najnowszych na stronie głównej i przyciski Previous / Next aktualizują się same.

Żeby schować utwór, zaznacz **Ukryj ten utwór na stronie**. Nie musisz go wtedy usuwać.

### Nowe wydarzenie
**Events → 2026** (albo inny rok) → **Wydarzenia → Add**.
- Data, tytuł (pogrubiony), opis po tytule, miejsce.
- Wydarzenia kilkudniowe: dodaj datę końcową. Strona pokaże np. „9–13 Jun”.
- Kolejność w formularzu nie ma znaczenia, bo strona sortuje sama.

**Nowy rok (2027):** **Events → Add an entry**, w polu Rok wpisz `2027` i dodaj wydarzenia. Na stronie pojawi się sekcja (2027) na samej górze.

### Bio
**Bio**: tu edytujesz pierwszy (duży) akapit, dalszą część biogramu, zdjęcie i podpis.

Przy plikach do pobrania każda pozycja ma albo wgrany **Plik** (PDF, ZIP), albo **link zewnętrzny**, np. do Google Drive w przypadku dużej paczki zdjęć. Pozycja bez pliku i bez linku nie pojawia się na stronie.

### Kontakt i social media
**Contact**: e-mail, telefon (opcjonalnie), lokalizacja i linki społecznościowe. Lista linków jest wspólna dla strony głównej i zakładki Contact. Możesz dodawać, usuwać i zmieniać kolejność przeciąganiem.

W tej samej sekcji są też:
- zdjęcie na stronie głównej;
- liczba najnowszych utworów na stronie głównej (domyślnie 8);
- przełącznik pikselowego glitchu na miniaturach.

---

## Rozmiary plików
- Okładki: JPG o szerokości 1200–1600 px, do ok. 500 KB. Panel przyjmie do 8 MB, ale strona będzie się wtedy wolniej ładować.
- Pliki do pobrania: do 50 MB. Większe paczki (np. zdjęcia w wysokiej rozdzielczości) najlepiej trzymać na Google Drive lub Dropbox i wkleić link.

## Zabezpieczenia
- **Opis utworu i biogram** (pola z formatowaniem) przechodzą przez filtr: zostaje tylko pogrubienie, kursywa, akapity, listy, cytaty, nagłówki i linki. Skrypty, ramki, style i atrybuty typu `onclick` są usuwane.
- **Wszystkie adresy** (linki, social media, pliki, obrazy) są sprawdzane. Dozwolone są tylko `https://`, `http://`, `mailto:`, `tel:` i pliki z repozytorium. Adres typu `javascript:` lub `data:` zatrzymuje publikację.
- Linki zewnętrzne otwierają się w nowej karcie z `rel="noopener noreferrer"`.
- Strona nie zawiera żadnych skryptów, a nagłówek Content-Security-Policy blokuje ich uruchamianie.
- W repozytorium nie ma żadnych haseł ani kluczy. Publikacja używa wyłącznie wbudowanego, tymczasowego uprawnienia GitHub Actions.

## Zdjęcia
Wgrywaj zdjęcia w dowolnym rozmiarze (do 8 MB). Przy publikacji powstają z nich automatycznie lekkie wersje WebP o szerokości 480, 960 i 1600 px, a przeglądarka pobiera tę, która pasuje do ekranu. Oryginał zostaje w repozytorium bez zmian.

## Gdy coś nie działa
- Przed publikacją treść jest automatycznie sprawdzana. Jeśli zawiera błąd (np. nieprawidłową datę albo niebezpieczny link), publikacja się zatrzymuje, a dotychczasowa strona działa dalej bez zmian.
- Czerwony krzyżyk w zakładce **Actions** oznacza, że publikacja się nie udała. Kliknij go, a potem krok **Sprawdzenie treści**: zobaczysz po polsku, który plik i które pole trzeba poprawić. Po poprawieniu w panelu publikacja uruchomi się sama.
- Komunikaty „Uwaga” nie blokują publikacji. Informują np. o linkach bez adresu, które są ukryte.
- Każda zmiana zapisuje się w historii repozytorium (**Commits**), więc zawsze można wrócić do wcześniejszej wersji.

## Dla programisty
Do uruchomienia lokalnie potrzebny jest Node.js 20 lub nowszy:

```
npm ci             # instalacja dokładnie wg package-lock.json
npm run validate   # sprawdzenie treści w content/
npm test           # testy sanitizacji i walidacji
npm run build      # strona trafia do dist/ (BASE_PATH=/repo dla 404.html pod github.io)
npm run check      # kontrola dist/: linki, obrazy, brak skryptów, rel, CSP
npm run preview    # podgląd pod http://localhost:3000
```

- Szablon wyglądu: `src/page.njk`, style: `src/style.css`.
- Generator: `build.mjs`; walidacja: `lib/content.mjs`; sanitizacja i adresy: `lib/security.mjs`; obrazy: `lib/images.mjs`.
- Wszystkie adresy na stronach są względne (`../style.css`), więc ta sama strona działa pod domeną i pod podkatalogiem github.io. Wyjątkiem jest `404.html`: korzysta z `BASE_PATH`, który workflow odczytuje z ustawień Pages.
- Akcje GitHub są przypięte do SHA commitów. Przy aktualizacji wersji trzeba zmienić SHA i komentarz z numerem wersji.
- Konfiguracja panelu: `.pages.yml`.
