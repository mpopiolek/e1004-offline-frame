# Plan implementacji PC inbox → epdgz (klik / sync → SD)

## Przegląd

Dodajemy tryb **`photoframe-process sync <root>`** w `process-cli`: użytkownik kopiuje JPG do `inbox/<Album>/`, **klika skrót** (plik `.bat` w folderze roboczym), jednorazowo powstaje **`images/<Album>/`** (`.epdgz` + miniatury `.jpg`) do skopiowania na kartę jako `/storage/images/`. Bez firmware, bez procesu w tle, bez `--serve` / `--upload` / HTTP do ramki. Tryb ciągły `watch` **poza MVP** (rzadki deploy ~raz na rok).

## Analiza bieżącego stanu

- **Batch albumów** już istnieje: `processFolderStructure` w `process-cli/cli.js` skanuje podkatalogi jako albumy i woła `processImageFile` — ale **nie mapuje** `inbox/` → `images/`, **nie ma idempotencji** i ignoruje luźne pliki w root wejścia (`cli.test.js`).
- **Konwersja JPG → epdgz** jest w `processImageFile` + `processImagePipeline` (`utils.js`); domyślnie `generateThumbnail: true` (`cli.js` ok. 1148).
- **Firmware (E1004 offline):** `/storage/images/<album>/`, rotacja tylko `.bmp` / `.png` / **`.epdgz`** (`main/display_manager.c` ok. 770–771).
- **Rozmiar panelu E1004:** 1200×1600 (`boards/boards.json`); preprocess na PC (`offline-sd-slimdown`).

### Kluczowe odkrycia:

- Wzorzec wyjścia: `/<album>/<stem>.epdgz` + `/<album>/<stem>.jpg`.
- Reguły nazw albumów: `album_name.c`.
- Użytkownik woli **jednorazową konwersję po kliknięciu** zamiast watchera w tle.

## Pożądany stan końcowy

1. Folder roboczy, np. `Ramka-zdjecia/`:
   - `inbox/Wakacje/foo.jpg` → po kliknięciu skrótu → `images/Wakacje/foo.epdgz` + `foo.jpg`.
2. Skrót Windows wskazuje na `Konwertuj-na-ramke.bat` w tym folderze (uruchamia `sync` względem `%~dp0`).
3. Kopia `images/` na kartę → rotacja offline na ramce.
4. **Drugie kliknięcie** bez zmian w JPG **nie psuje** gotowych plików (idempotencja po mtime).
5. `make test-process-cli` zielone; ścieżka `sync` bez HTTP.

## Czego NIE robimy

- Zmiany firmware, webapp (opcjonalny link w README root — nie wymagane).
- `--serve`, `--upload`, `--direct`, `--device-parameters`, `--host` w docs MVP i domyślnym `.bat`.
- **Tryb `watch` / chokidar / debounce** w MVP (możliwy później jako rozszerzenie).
- Auto-zapis na kartę SD, włączanie albumów w NVS ramki.
- Usuwanie JPG z `inbox/` po sukcesie.
- Wejście z katalogu `images/`.

## Podejście do implementacji

1. **Wydzielić** pipeline i ścieżki `inbox → images` + `shouldSkipConversion`.
2. **`sync.js`**: jeden przebieg po wszystkich albumach w `inbox/` (pomijając `_failed`), z idempotencją i kwarantanną błędów.
3. **Szablon workspace** z `.bat` + krótka instrukcja PL dla użytkownika nietechnicznego.
4. **Testy Jest** — bez fake timerów debounce.

## Krytyczne szczegóły implementacji

- **Walidacja albumu:** jak w poprzednim planie (`album_name`); `_failed` nie jest albumem.
- **Idempotencja:** pomiń gdy `mtime(epdgz) ≥ mtime(jpg)` i thumb (jeśli generowany) spełnia to samo względem źródła.
- **Kwarantanna:** błąd → przeniesienie źródła do `inbox/_failed/<Album>/`.
- **`.bat`:** `cd /d "%~dp0"`; wywołanie `node "<ścieżka-do-repo>/process-cli/cli.js" sync "%~dp0"` lub `npx photoframe-process sync .` jeśli CLI globalnie zainstalowane — docs **preferują** wariant względny z plikiem `sync-config.cmd` generowanym przy pierwszej konfiguracji (patrz faza 3).

## Faza 1: Kontrakt pipeline (refaktor bez zmiany zachowania batch)

### Przegląd

Udostępnienie wspólnej ścieżki konwersji dla `sync` i istniejącego CLI; funkcje ścieżek i idempotencji.

### Wymagane zmiany:

#### 1. Moduł pojedynczego pliku

**Plik**: `process-cli/pipeline-file.js` (nowy)

**Cel**: Przenieść `processImageFile` oraz `isImageFile` z `cli.js`.

**Kontrakt**: Eksporty jak w obecnej implementacji (`cli.js` ~565–755).

#### 2. Opcje przetwarzania współdzielone z CLI

**Plik**: `process-cli/cli-options.js` (nowy)

**Cel**: `buildProcessOptions(commanderOptions, presetParams, deviceSettings?)` — jedna ścieżka budowy opcji z akcji głównej (`cli.js` ok. 1115–1200).

**Kontrakt**: `sync` wywołuje z `deviceSettings = null`.

#### 3. Ścieżki inbox i idempotencja

**Plik**: `process-cli/inbox-paths.js` (nowy)

**Cel**: Czyste funkcje testowalne bez I/O sieciowego.

**Kontrakt**:
- `resolveInboxPaths(root, inboxRelativeFile)` → `{ source, destEpdgz, destThumb, album }`
- `shouldSkipConversion(...)` — reguła mtime
- `isValidAlbumDirName(name)`

#### 4. Podłączenie batch do modułu

**Plik**: `process-cli/cli.js`

**Cel**: `processFolderStructure` używa `pipeline-file.js`; testy `cli.test.js` bez regresji.

### Kryteria sukcesu:

#### Weryfikacja automatyczna:

- `make test-process-cli`
- `make format-check`

#### Weryfikacja ręczna:

- Batch jednorazowy jak przed refaktorem (porównanie `.epdgz` na fixture)

---

## Faza 2: Podkomenda `sync`

### Przegląd

Jednorazowe przetworzenie całego `inbox/` → `images/`; domyślnie `-d 1200x1600`, `epdgz`, miniatury włączone; podsumowanie na stdout (ile przetworzono / pominięto / błędów).

### Wymagane zmiany:

#### 1. Silnik sync

**Plik**: `process-cli/sync.js` (nowy)

**Cel**: `runSync(root, options)` — skan `root/inbox/<Album>/`, dla każdego obrazu: jeśli `shouldSkipConversion` → licznik skipped; inaczej `processImageFile` do `root/images/<Album>/`; błędy → `_failed`.

**Kontrakt**:
- Tworzy `root/images/<Album>/` i `root/inbox/_failed/<Album>/` w razie potrzeby
- Exit code **0** jeśli brak błędów; **1** jeśli był choć jeden błąd (`.bat` może pokazać komunikat)
- Brak importu upload / serve / fetch device

#### 2. Rejestracja Commander

**Plik**: `process-cli/cli.js`

**Cel**: Subpolecenie `sync <root>` z opcjami przetwarzania (`-d`, `--format`, `--auto-orient`, `--preset`, …), **bez** `--upload` / `--serve` / `--host`.

**Kontrakt**:
- Domyślne wymiary w `sync`: **1200×1600** gdy nie podano `-d`
- Flaga opcjonalna `--dry-run` (tylko lista: convert / skip / invalid album) — pomocne w testach, nie wymagana w `.bat`

#### 3. package.json

**Plik**: `process-cli/package.json`

**Cel**: Dodać nowe moduły do pola `files`; **bez** zależności `chokidar`.

### Kryteria sukcesu:

#### Weryfikacja automatyczna:

- `make test-process-cli` (z testami sync z fazy 3 możliwymi w tym samym PR)

#### Weryfikacja ręczna:

- `photoframe-process sync ./Ramka-zdjecia` po wrzuceniu JPG do `inbox/Default/` tworzy pliki w `images/Default/`
- Drugie uruchomienie — komunikat o pominiętych, brak nadpisania mtime wyjść

---

## Faza 3: Szablon folderu, skrót, testy, dokumentacja

### Przegląd

Gotowy „pakiet użytkownika” do skopiowania na dysk + testy + README.

### Wymagane zmiany:

#### 1. Szablon workspace

**Plik**: `process-cli/templates/ramka-sd-workspace/` (nowy katalog)

**Cel**: Struktura startowa:

- `inbox/Default/.gitkeep` (lub krótki `README.txt` po polsku: „tutaj albumy”)
- `images/.gitkeep`
- `Konwertuj-na-ramke.bat` — uruchamia `sync` na katalogu bat-a
- `Ustaw-sciezke-cli.bat` (jednorazowo) — zapisuje ścieżkę do `cli.js` lub `node_modules/.bin` w pliku `cli-path.txt` obok bata (żeby skrót działał bez globalnego instalowania npm)

**Kontrakt**:
- Po konwersji: `pause` z komunikatem PL (sukces / „były błędy — sprawdź inbox\_failed”)
- Kodowanie bat: CP1250 lub ASCII bez polskich znaków w echo (uniknąć problemów w cmd)

#### 2. Testy

**Plik**: `process-cli/test/inbox-paths.test.js`, `process-cli/test/sync.test.js`

**Cel**: Idempotencja, happy path, kwarantanna, brak HTTP; drugi `runSync` → skipped.

#### 3. README process-cli

**Plik**: `process-cli/README.md`

**Cel**: Sekcja **Offline SD (sync + skrót)** — workflow: skopiuj szablon → ustaw ścieżkę CLI → wrzuć JPG do `inbox` → klik bat → kopiuj `images` na kartę. Przykład:

`photoframe-process sync ./Ramka-zdjecia -d 1200x1600 --auto-orient`

**Kontrakt**: Watcher wzmiankowany jednym zdaniem jako „możliwe później”, bez instrukcji.

#### 4. Instrukcja dla użytkownika

**Plik**: `process-cli/templates/ramka-sd-workspace/JAK-UZYC.txt` (PL, nietechnicznie)

**Cel**: 5–7 kroków: inbox → klik → images → SD → ramka; album `Default` vs inne.

### Kryteria sukcesu:

#### Weryfikacja automatyczna:

- `make test-process-cli`
- `make format-check`

#### Weryfikacja ręczna:

- Rozpakuj szablon na Windows, ustaw ścieżkę, klik skrótu po 2 JPG
- Kopia `images/` na SD E1004 + rotacja offline
- Drugie kliknięcie bez zmian — szybki przebieg, pliki nietknięte

---

## Strategia testowania

### Testy jednostkowe:

- `shouldSkipConversion`, `isValidAlbumDirName`

### Testy integracyjne:

- `runSync` happy path, idempotencja, `_failed`, podsumowanie liczników

### Kroki testowania ręcznego:

1. Szablon + inbox + klik bat
2. SD + ramka offline
3. Ponowny klik (idempotencja)

## Zagadnienia wydajnościowe

- Jednorazowy przebieg przy ~setkach zdjęć raz na rok — serializacja w pętli wystarczy; brak równoległości w MVP.
- Log co N plików przy dużych albumach.

## Uwagi dotyczące migracji

- Istniejący batch `photoframe-process <dir-albumów> -o ...` bez zmian semantyki.

## Odnośniki

- Parent: `context/changes/offline-sd-slimdown/change.md`, `research.md`
- Firmware: `main/config.h`, `main/display_manager.c`
- CLI: `process-cli/cli.js`

## Postęp

> Konwencja: `- [ ]` oczekujące, `- [x]` wykonane. Dodaj ` — <commit sha>` po wylądowaniu kroku. Nie zmieniaj nazw tytułów kroków.

### Faza 1: Kontrakt pipeline

#### Automatyczne

- [x] 1.1 `make test-process-cli` po refaktorze modułów pipeline — 4710c63
- [x] 1.2 `make format-check` — 4710c63

#### Ręczne

- [x] 1.3 Porównanie wyjścia batch przed/po na jednym fixture JPG — 4710c63

### Faza 2: Podkomenda sync

#### Automatyczne

- [x] 2.1 `make test-process-cli` z zarejestrowaną subkomendą sync — fc0c29b

#### Ręczne

- [x] 2.2 Dwa uruchomienia sync: konwersja + idempotencja — fc0c29b

### Faza 3: Szablon, skrót, testy, dokumentacja

#### Automatyczne

- [x] 3.1 `make test-process-cli` z `sync.test.js` i `inbox-paths.test.js` — 8bffa5b
- [x] 3.2 `make format-check` — 8bffa5b

#### Ręczne

- [x] 3.3 Klik `Konwertuj-na-ramke.bat` na Windows po wrzuceniu JPG — 8bffa5b
- [x] 3.4 Kopia `images/` na SD E1004 i rotacja offline — 8bffa5b