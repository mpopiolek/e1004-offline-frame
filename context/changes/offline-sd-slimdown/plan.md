# Plan implementacji Offline SD slimdown

## Przegląd

Okrojony firmware ramki e-paper dla **reTerminal E1004**: odczyt albumów z karty SD, przyciski Refresh/Next/Prev, deep sleep, bez usług sieciowych (URL, HA, AI, OTA przez sieć). Zdjęcia w MVP to pliki **`.epdgz`** z `process-cli` na PC (rozdzielczość panelu **1200×1600**). Sterowanie buildem: `CONFIG_RAMKA_OFFLINE=y` (domyślnie w tym forku), opcjonalny `CONFIG_RAMKA_LAN` na późniejszy tryb B.

## Analiza bieżącego stanu

- Wake timer/rotate: WiFi tylko przy `url`, HA lub daily OTA — przy `storage` i bez HA/OTA radio może pozostać wyłączone (`main/main.c:489-515`).
- Cold boot / BOOT wake: bezwarunkowo `wifi_manager_init`, provisioning AP, `http_server_init`, `startup_online_work` (`main/main.c:867-987`).
- Rotacja SD: skan `.bmp`, `.png`, `.epdgz` — **bez `.jpg`** (`main/display_manager.c:770-771`); `display_manager_show_image` nie używa `image_processor` dla plików z SD.
- Brak `CONFIG_RAMKA_*`; wszystkie moduły sieciowe zawsze w `main/CMakeLists.txt`.
- Webapp: pełne Settings (URL, HA, AI), OTA UI; embed gzip w CMake.
- E1004: SD SPI współdzielone z panelem 13.3"; CLEAR = Prev/left GPIO4 (`board_seeedstudio_reterminal_e1004.h`); auto light sleep wyłączone na boardzie z powodu SPI.

### Kluczowe odkrycia:

- Choke point cięcia: `trigger_image_rotation` + warunki WiFi w `deep_sleep_wake_main` oraz osobno interactive boot.
- Jakość „jak upstream” w MVP = preprocess na PC (dither/paleta w `process-cli`), nie dekoder JPEG na SD.
- `WYMAGANIA.md` §9.1 wymaga aktualizacji (JPEG/PNG → `.epdgz`).

## Pożądany stan końcowy

1. `./build.py --board seeedstudio_reterminal_e1004` z domyślnym sdkconfig offline produkuje firmware bez aktywnych wywołań URL fetch / HA notify / `esp_https_ota`.
2. Urządzenie po wake z timera lub przycisku Next pokazuje losowo/sekwencyjnie pliki `.epdgz` z włączonych albumów bez łączenia WiFi.
3. Cold boot w buildzie offline nie odpala AP ani HTTP (ścieżka przycisków + ewentualnie pierwsza rotacja z SD).
4. README PL: struktura katalogów na SD, komenda `photoframe-process`, przyciski E1004.
5. `make test-host`, `make test-webapp`, `make test-process-cli`, `make format-check` przechodzą.

## Czego NIE robimy

- Tryb B (LAN, upload, gallery) w MVP — tylko `CONFIG_RAMKA_LAN` na przyszłość.
- Dekodowanie `.jpg` z SD przez `image_processor` na urządzeniu.
- Macierz CI wszystkich płytek z `boards.json`.
- Usuwanie `--serve` z `process-cli` (zostaje w repo).
- Watcher auto-konwersji folderu w firmware.

## Podejście do implementacji

Wprowadzić dwa Kconfigi w komponencie `main` (lub `Kconfig.projbuild`), spiąć z `main/CMakeLists.txt` (warunkowe SRCS i `PRIV_REQUIRES`), warunkowymi gałęziami w `main.c`, `utils.c`, `http_server.c` (lub wyłączeniem całego serwera offline). Webapp budować z env `VITE_RAMKA_OFFLINE=true` usuwając trasy/komponenty. Dokumentacja i `WYMAGANIA.md` zsynchronizowane z `.epdgz`-only.

## Krytyczne szczegóły implementacji

- **Sekwencjonowanie stanu (E1004):** nie włączać WiFi ani długich zadań sieciowych w tej samej sesji co intensywny odczyt SD przed zakończeniem `display_manager_show_image` — board już wyłącza auto light sleep; offline path powinien unikać przywracania `wifi_manager_keep_reconnecting` w interactive boot.
- **BOOT hold forget WiFi:** zachowane jak upstream; przy `CONFIG_RAMKA_OFFLINE` upewnić się, że handler nie zakłada działającego stacku sieci (bezpieczny no-op lub ten sam kod co dziś, jeśli init nie nastąpił).

## Faza 1: Fundament Kconfig i build

### Przegląd

Dodać flagi produktu, domyślny profil E1004 offline, powiązanie z webapp i dokumentacją build.

### Wymagane zmiany:

#### 1. Kconfig produktu

**Plik**: `main/Kconfig.projbuild` (nowy) lub równoważnik w drzewie IDF

**Cel**: Udostępnić `CONFIG_RAMKA_OFFLINE` (default y w fork) oraz `CONFIG_RAMKA_LAN` (default n); `LAN` zależne od `!OFFLINE` lub select — offline wyklucza LAN w MVP.

**Kontrakt**: Makra `CONFIG_RAMKA_OFFLINE` / `CONFIG_RAMKA_LAN` widoczne w całym `main/`.

#### 2. Sdkconfig defaults E1004 offline

**Plik**: `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004` (rozszerzenie) lub dodatkowy fragment ładowany przez `build.py` / docs

**Cel**: Domyślny build forka = E1004 + `CONFIG_RAMKA_OFFLINE=y`, board driver E1004, bez włączania LAN.

**Kontrakt**: `./build.py --board seeedstudio_reterminal_e1004` bez ręcznego menuconfig ustawia offline.

#### 3. CMake warunkowe

**Plik**: `main/CMakeLists.txt`

**Cel**: Przy OFFLINE wyłączyć z kompilacji (lub zastąpić stubami) `ha_integration.c`, `ota_manager.c`, `cert_pin.c`, `network_backoff.c`, fragmenty `utils.c` — oraz zmniejszyć `PRIV_REQUIRES` (`esp_https_ota`, `esp_http_client` tylko jeśli LAN).

**Kontrakt**: Build offline nie linkuje `esp_https_ota`; jawna lista SRCS per flaga.

#### 4. Webapp build hook

**Plik**: `webapp/vite.config.*`, `package.json` scripts, ewent. `build.py`

**Cel**: Przekazać `VITE_RAMKA_OFFLINE` / `VITE_RAMKA_LAN` do buildu; dokumentować w README deweloperskim.

**Kontrakt**: `npm run build` z flagą offline wyklucza komponenty URL/HA/AI/OTA z bundla.

#### 5. Host tests — polityka offline

**Plik**: `host_tests/` (np. `test_ota_policy.cpp`, `test_wake_policy.cpp` jeśli dotknięte stubami)

**Cel**: Dodać lub zaktualizować testy dla logiki „nie budź sieci przy storage-only” gdy HA/OTA wyłączone compile-time.

**Kontrakt**: `make test-host` zielone po zmianach stubów.

### Kryteria sukcesu:

#### Weryfikacja automatyczna:

- `make test-host`
- `make format-check`
- Kompilacja firmware (gdy dostępne ESP-IDF): `python build.py --board seeedstudio_reterminal_e1004 --steps firmware` po webapp/splash — lub zweryfikować w CI/local IDF w fazie 5

#### Weryfikacja ręczna:

- `menuconfig` pokazuje flagi RAMKA; domyślne wartości zgodne z briefem

---

## Faza 2: Firmware — cięcie URL / HA / OTA / AI

### Przegląd

Usunąć aktywne ścieżki sieciowe usług zewnętrznych; wymusić `rotation_mode` storage; uprościć deep-sleep wake.

### Wymagane zmiany:

#### 1. `trigger_image_rotation` i URL fetch

**Plik**: `main/utils.c`, `main/utils.h`

**Cel**: Przy OFFLINE wyłączyć gałąź URL i companion fetch; zostawić wyłącznie storage → `display_manager_rotate_from_storage`.

**Kontrakt**: Brak wywołań HTTP client dla rotacji obrazu w buildzie offline.

#### 2. HA integration

**Plik**: `main/ha_integration.c`, call sites w `main.c`, `power_manager.c`, `http_server.c`

**Cel**: Stub `ha_is_configured()` → false i wyłączenie notify/veto przy OFFLINE; ewentualnie całkowite wycięcie pliku z CMake.

**Kontrakt**: `deep_sleep_wake_main` nie woła `ha_notify_online` w offline build.

#### 3. Network OTA

**Plik**: `main/ota_manager.c`, `main/ota_policy.c`, `main/periodic_tasks.c`, endpointy w `main/http_server.c`

**Cel**: Wyłączyć daily OTA check i API OTA; zachować politykę testowalną w `ota_policy.c` dla host tests lub oddzielić „network OTA” od logiki czystej.

**Kontrakt**: `ota_should_check_daily` / periodic tasks nie startują HTTPS OTA przy OFFLINE.

#### 4. Cert pin, backoff, remote URL config

**Plik**: `main/cert_pin.c`, `main/network_backoff.c`, `main/config_apply.c`, `main/config_manager.c`

**Cel**: Usunąć lub stubować klucze NVS i apply dla URL/HA/AI keys; domyślnie `ROTATION_MODE_STORAGE` na wszystkich boardach (w tym bez SD — storage z flash jeśli dostępne).

**Kontrakt**: `config_manager` nie eksponuje aktywnych pól API keys / ha_url w offline.

#### 5. Deep sleep wake path

**Plik**: `main/main.c` (`deep_sleep_wake_main`)

**Cel**: Przy OFFLINE warunek WiFi tylko false; usunąć `ensure_http_server_running` dla HA; zachować rotate timer/button i `trigger_image_rotation`.

**Kontrakt**: Timer wake + storage nie woła `wifi_manager_init`.

### Kryteria sukcesu:

#### Weryfikacja automatyczna:

- `make test-host`
- `make test-process-cli` (bez regresji splash path)

#### Weryfikacja ręczna:

- Log serial na timer wake: brak „Initializing WiFi”; rotacja `.epdgz` działa

---

## Faza 3: Firmware — cold boot / interactive path (offline)

### Przegląd

Oddzielić ścieżkę „USB/cold boot” od upstream always-on WiFi; przy OFFLINE wejść w tryb przycisków bez sieci.

### Wymagane zmiany:

#### 1. Interactive `app_main` po cold boot

**Plik**: `main/main.c` (sekcja ~857-987)

**Cel**: Pod `CONFIG_RAMKA_OFFLINE` pominąć `wifi_manager_init`, provisioning AP, `http_server_init`, `startup_online_work`, `late_wifi_task`, mDNS; uruchomić `button_task` i ewentualnie początkową rotację z SD lub czekanie na użytkownika.

**Kontrakt**: Cold boot offline nie emituje SSID AP ani nie nasłuchuje na 80.

#### 2. `CONFIG_RAMKA_LAN` gałąź

**Plik**: `main/main.c`, `main/wifi_provisioning.c` (bez zmian funkcjonalnych w MVP poza `#ifdef`)

**Cel**: Zachować obecną ścieżkę upstream za `CONFIG_RAMKA_LAN=y` na przyszłość.

**Kontrakt**: Jeden plik `main.c` z czytelnym podziałem OFFLINE vs LAN.

#### 3. BOOT hold forget WiFi

**Plik**: `main/main.c` (`button_task`)

**Cel**: Zostawić zachowanie upstream; przy OFFLINE bez init WiFi upewnić się, że forget/reprovision nie powoduje crash (guard na stanie stacku).

**Kontrakt**: Długie przytrzymanie Refresh nie restartuje w pętli bez sensu.

#### 4. Splash / OOBE

**Plik**: `main/splash_screen.c`, `scripts/generate_splash.py`

**Cel**: Offline nie pokazuje QR WiFi na cold boot; splash setup_complete/wifi_rejected nie są używane w OFFLINE (lub pozostają tylko dla LAN build).

**Kontrakt**: Brak ekranów zachęcających do provisioningu w offline.

### Kryteria sukcesu:

#### Weryfikacja automatyczna:

- `make test-host`
- `make test-webapp` (jeśli zmieniono flagi buildu w tej fazie)

#### Weryfikacja ręczna:

- Cold boot z kartą SD: brak AP; Next/Prev/Refresh zgodnie z `docs/WIFI_SETUP.md` / BOARDS dla E1004
- Odczyt wielu `.epdgz` z albumu bez timeoutów SD

---

## Faza 4: Webapp slim i embed

### Przegląd

Usunąć z UI i API powierzchnie URL, HA, AI, OTA sieciowe; zmniejszyć gzip embed.

### Wymagane zmiany:

#### 1. Komponenty Settings / OTA / Upload AI

**Plik**: `webapp/src/components/SettingsPanel.vue`, `OtaUpdate.vue`, `ImageUpload.vue` (i powiązane trasy)

**Cel**: Warunkowa kompilacja lub usunięcie sekcji przy `VITE_RAMKA_OFFLINE`; zostawić ustawienia lokalne potrzebne w przyszłym LAN (orientacja, paleta, albumy) tylko jeśli `VITE_RAMKA_LAN` — w MVP offline mogą być całkowicie nieembedowane.

**Kontrakt**: Brak pól `openai_api_key`, `ha_url`, auto-rotate URL w bundlu offline.

#### 2. Testy vitest

**Plik**: `webapp/src/**/*.test.ts`, `webapp/src/**/*.spec.ts`

**Cel**: Zaktualizować lub usunąć testy odnoszące się do wyciętych sekcji; dodać test „offline build nie eksportuje zakładek X” jeśli jest helper.

**Kontrakt**: `make test-webapp` zielone.

#### 3. Embed CMake

**Plik**: `main/CMakeLists.txt` (`EMBED_FILES`)

**Cel**: Po zmniejszeniu bundla zaktualizować listę gzip; przy całkowitym braku serwera offline rozważyć minimalny placeholder (tylko jeśli linker wymaga — inaczej pominąć HTTP assets).

**Kontrakt**: Firmware linkuje aktualne nazwy plików z `webapp/dist`.

#### 4. `http_server` w LAN-only

**Plik**: `main/http_server.c`

**Cel**: Przy OFFLINE wyłączyć rejestrację tras OTA/URL/trust; w MVP offline serwer może nie startować w ogóle.

**Kontrakt**: Brak endpointów sieciowych usług w mapie routingu offline.

### Kryteria sukcesu:

#### Weryfikacja automatyczna:

- `make test-webapp`
- `cd webapp && npm run build` z `VITE_RAMKA_OFFLINE=true`

#### Weryfikacja ręczna:

- Rozmiar `index.js.gz` mniejszy niż przed cięciem (porównanie przed/po w logu build)

---

## Faza 5: Dokumentacja, WYMAGANIA, akceptacja E1004

### Przegląd

README PL, aktualizacja wymagań, instrukcja process-cli pod 1200×1600, checklist MVP na sprzęcie.

### Wymagane zmiany:

#### 1. README projektu (PL)

**Plik**: `README.md` (nowa sekcja lub fork README)

**Cel**: Flash USB, layout SD (`/albums/...`), włączanie albumów, pipeline `photoframe-process input.jpg -o album/ -d 1200x1600 --format epdgz`, mapowanie przycisków E1004, wyjaśnienie że JPG z telefonu **nie** wrzuca się surowo.

**Kontrakt**: Nowy użytkownik bez czytania kodu potrafi przygotować kartę.

#### 2. WYMAGANIA.md

**Plik**: `WYMAGANIA.md`

**Cel**: §9.1: akceptacja `.epdgz` (i opcjonalnie BMP/PNG); §10: odhaczyć ustalone decyzje; §5.1 notka że upstream nie robi aspect-rotate (R2 / preprocess PC).

**Kontrakt**: Brak sprzeczności z `change.md`.

#### 3. docs/BOARDS.md / DEV.md

**Plik**: `docs/DEV.md`, `docs/BOARDS.md`

**Cel**: Wskazać E1004 jako primary fork; komenda build; ostrzeżenie SPI shared bus.

**Kontrakt**: Spójność z `boards.json` resolution 1200×1600.

#### 4. process-cli README (MVP ścieżka)

**Plik**: `process-cli/README.md`

**Cel**: Krótka sekcja „Offline E1004” z przykładem `--device-config` export lub `-d 1200x1600`; `--serve` oznaczyć jako nie-MVP.

**Kontrakt**: Przykład kopialny jedną komendą.

### Kryteria sukcesu:

#### Weryfikacja automatyczna:

- `make test-host`, `make test-webapp`, `make test-process-cli`, `make format-check`

#### Weryfikacja ręczna:

- Flash E1004, karta z 3+ `.epdgz`, 24h test: rotate, clear, timer wake
- Potwierdzenie braku połączenia WiFi (router / sniffer / log „WiFi not init”)

---

## Strategia testowania

### Testy jednostkowe:

- `ota_policy`, `wake_policy`, `config_manager` — domyślny tryb storage; brak triggerów sieci przy OFFLINE
- `image_pick` / `album_manager` — bez zmian funkcjonalnych; regression dla `.epdgz`
- Webapp — brak renderu wyciętych zakładek w trybie offline build

### Testy integracyjne:

- `build.py` pełny łańcuch na Windows/Linux (webapp + splash + firmware) dla E1004

### Kroki testowania ręcznego:

1. Wygenerować album: `photoframe-process *.jpg -o sd/album1/ -d 1200x1600 --format epdgz`
2. Włożyć SD, włączyć ramkę — pierwsze zdjęcie bez WiFi
3. Next → kolejne; Prev → clear panelu
4. Ustawić krótki timer rotacji — wake z deep sleep
5. Cold boot z USB — nadal brak AP

## Zagadnienia wydajnościowe

- Duże `.epdgz` są gotowe pod panel — odczyt SD sekwencyjny, bez dekodowania JPEG na chipie.
- Unikać równoległego WiFi i odczytu SD na E1004 (wspólny SPI).

## Uwagi dotyczące migracji

- Istniejące urządzenia z NVS URL/HA: przy pierwszym boot offline ignorować klucze; opcjonalnie factory reset w README.
- Użytkownicy z surowymi JPG na SD: dokumentacja musi wyraźnie mówić o konwersji — pliki `.jpg` nie pojawią się w rotacji.

## Odnośniki

- Badania: `context/changes/offline-sd-slimdown/research.md`
- Wymagania: `WYMAGANIA.md`
- Wake gating: `main/main.c:489-515`
- SD extensions: `main/display_manager.c:770-771`
- E1004 board: `components/board_hal/include/board_seeedstudio_reterminal_e1004.h`

## Postęp

> Konwencja: `- [ ]` oczekujące, `- [x]` wykonane. Dodaj ` — <commit sha>` po wylądowaniu kroku. Nie zmieniaj nazw tytułów kroków.

### Faza 1: Fundament Kconfig i build

#### Automatyczne

- [x] 1.1 `make test-host` — f97d5bd
- [x] 1.2 `make format-check` — f97d5bd

#### Ręczne

- [x] 1.3 Menuconfig / defaults E1004 offline zgodne z briefem — f97d5bd

### Faza 2: Firmware — cięcie URL / HA / OTA / AI

#### Automatyczne

- [x] 2.1 `make test-host`
- [x] 2.2 `make test-process-cli`

#### Ręczne

- [x] 2.3 Timer wake: log bez init WiFi; rotacja `.epdgz`

### Faza 3: Firmware — cold boot / interactive path (offline)

#### Automatyczne

- [x] 3.1 `make test-host`
- [x] 3.2 `make test-webapp` (jeśli dotknięte flagi w tej fazie)

#### Ręczne

- [ ] 3.3 Cold boot bez AP; przyciski E1004; stabilny odczyt SD

### Faza 4: Webapp slim i embed

#### Automatyczne

- [x] 4.1 `make test-webapp` — 49bcc8a
- [x] 4.2 `cd webapp && npm run build` z `VITE_RAMKA_OFFLINE=true` — 49bcc8a

#### Ręczne

- [x] 4.3 Mniejszy rozmiar bundla gzip vs baseline — 49bcc8a

### Faza 5: Dokumentacja, WYMAGANIA, akceptacja E1004

#### Automatyczne

- [x] 5.1 `make test-host`, `make test-webapp`, `make test-process-cli`, `make format-check` — a4b8619

#### Ręczne

- [ ] 5.2 Flash E1004: album `.epdgz`, rotate/clear/timer, brak WiFi