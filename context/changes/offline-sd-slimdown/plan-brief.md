# Offline SD slimdown — Krótki plan

> Pełny plan: `context/changes/offline-sd-slimdown/plan.md`
> Badania: `context/changes/offline-sd-slimdown/research.md`

## Co i dlaczego

Okrajamy fork esp32-photoframe do **trybu A offline**: zdjęcia z karty SD, sterowanie przyciskami, deep sleep, **bez** URL / Home Assistant / AI / OTA sieciowego. Źródło zdjęć w MVP to pliki **`.epdgz`** przygotowane na PC (`process-cli`), nie surowe JPEG z telefonu na SD.

## Punkt wyjścia

Upstream już omija WiFi na timer/rotate wake, gdy rotacja jest `storage` i nie ma HA ani dziennego OTA — ale **cold boot** nadal włącza WiFi, captive portal i HTTP. Rotacja SD akceptuje tylko `.bmp` / `.png` / `.epdgz`. Brak flag `CONFIG_*` pod tryb offline.

## Pożądany stan końcowy

Po flashu na **reTerminal E1004** użytkownik wkłada kartę z albumem `.epdgz`, ramka pokazuje zdjęcia **bez sieci**, rotate/clear działają, timer deep sleep działa (gdy zegar dostępny). Build domyślny ma `CONFIG_RAMKA_OFFLINE=y`, bez aktywnych ścieżek fetch/HA/OTA. README PL opisuje layout SD i pipeline PC (`1200×1600`).

## Kluczowe podjęte decyzje

| Decyzja | Wybór | Dlaczego (1 zdanie) | Źródło |
| ------------------------------ | ------------------ | ----------------- | ---------------- |
| Tryb MVP | A (SD offline) | Minimalny produkt bez sieci | change.md / Plan |
| Format na SD | Tylko `.epdgz` (+ opcjonalnie `.bmp`/`.png` już wspierane) | Bez JPG na urządzeniu; bezpieczniej dla SPI SD E1004 | change.md / Plan |
| Cold boot / WiFi | `CONFIG_RAMKA_OFFLINE` + `CONFIG_RAMKA_LAN` (LAN off w MVP) | Jedna baza; tryb B włączany compile-time | Plan |
| Strategia cięcia | Kconfig + stuby; fizyczne cięcie webapp | §7 WYMAGANIA; mniejszy embed | Plan / Badania |
| Płytka docelowa | **Tylko** `seeedstudio_reterminal_e1004` | Twój sprzęt; 13.3" 1200×1600 | Plan |
| process-cli | Konwersja + splash; `--serve` zostaje w repo | Narzędzie dev/upstream; poza docs MVP | Plan |
| BOOT hold forget WiFi | Zachować jak upstream | Twoja decyzja UX | Plan |
| CI / build domyślny | E1004 offline; inne płytki bez gwarancji | Scope forka | Plan |

## Zakres

**W zakresie:**

- Flagi Kconfig i domyślny sdkconfig E1004 offline
- Wyłączenie URL/HA/OTA sieciowego/AI (firmware + webapp)
- Uproszczenie wake i interactive boot przy `CONFIG_RAMKA_OFFLINE`
- README PL + aktualizacja §9.1 `WYMAGANIA.md`
- Testy: `make test-host`, `make test-webapp`, `make test-process-cli`, `make format-check`

**Poza zakresem:**

- Tryb B (LAN panel, upload HTTP) — tylko haki pod `CONFIG_RAMKA_LAN`
- JPEG z SD przez `image_processor` na urządzeniu
- Wsparcie macierzy płytek w CI
- Auto-watcher folderu na PC (osobny skrypt użytkownika)

## Architektura / Podejście

Dwa przełączniki compile-time: **`CONFIG_RAMKA_OFFLINE`** (MVP=y) steruje firmware i buildem webapp; **`CONFIG_RAMKA_LAN`** (MVP=n) przywraca WiFi/HTTP/provisioning. Choke pointy: `trigger_image_rotation`, `deep_sleep_wake_main`, interactive `app_main` po wake. Obrazy: album SD → `display_manager_show_image` (`.epdgz`). PC: `photoframe-process … -d 1200x1600 --format epdgz`.

## Fazy w skrócie

| Faza | Co dostarcza | Kluczowe ryzyko |
| --------- | ----------------------- | ------------------------- |
| 1. Kconfig / build | Flagi, defaults E1004, hook webapp build | Brak `main/Kconfig` dziś — trzeba dodać |
| 2. Cięcie sieci firmware | Brak URL/HA/OTA/cert/backoff | Niedocięte HA/OTA → WiFi wraca na wake |
| 3. Cold boot offline | Brak WiFi/HTTP przy OFFLINE | E1004: SPI SD + panel — nie regress readów |
| 4. Webapp slim | Mniejszy embed, brak sekcji online | Rozjazd gzip list w `CMakeLists.txt` |
| 5. Docs + akceptacja | README PL, WYMAGANIA §9.1 | Użytkownik myli JPG z telefonu z `.epdgz` |

**Wymagania wstępne:** ESP-IDF jak upstream, Node dla webapp/process-cli, reTerminal E1004 do testów ręcznych.

**Szacowany wysiłek:** ~3–5 sesji implementacji w 5 fazach (firmware największy ułamek).

## Otwarte ryzyka i założenia

- Przy `keep_hold` forget-WiFi na offline build zachowanie musi być bezpieczne (brak NVS WiFi / komunikat / no-op).
- E1004: współdzielona szyna SPI SD+panel — unikać dodatkowego ruchu sieciowego podczas odczytu SD (już wyłączone auto light sleep na boardzie).
- Merge z upstream wymaga utrzymania flag; hard delete świadomie odrzucony.

## Kryteria sukcesu (podsumowanie)

1. E1004 + karta z `.epdgz` pokazuje zdjęcia z wyłączonym WiFi (lub bez inicjalizacji radio w buildzie offline).
2. Rotate i Clear (Prev/left) działają; deep sleep + wake timer/button.
3. Automatyczne testy host/webapp/process-cli zielone; README opisuje workflow PC → SD.