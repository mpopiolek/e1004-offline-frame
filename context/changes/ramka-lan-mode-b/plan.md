# Plan implementacji Tryb B LAN (E1004)

## Przegląd

Opcjonalny build **trybu B** dla **Seeed reTerminal E1004**: WiFi w LAN, panel WWW (provisioning, ustawienia, galeria/upload), rotacja z karty SD (`.epdgz`), **bez** URL / Home Assistant / AI / HTTPS OTA. Domyślny build produktu pozostaje **tryb A** (`CONFIG_RAMKA_OFFLINE=y`). Sterowanie: `CONFIG_RAMKA_OFFLINE=n`, `CONFIG_RAMKA_LAN=y`, webapp `npm run build:lan`.

## Analiza bieżącego stanu

Zob. `research.md`. Skrót: `CONFIG_RAMKA_LAN` jest w Kconfig, ale nie w C; `OFFLINE=n` przywraca pełny upstream (`ha_integration`, `ota_manager`, URL fetch, cold boot WiFi). Webapp `build:lan` istnieje bez pełnego kontraktu UI i bez integracji w `build.py`.

## Pożądany stan końcowy

1. Overlay sdkconfig (np. `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004.lan`) + dokumentowana komenda build/flash LAN.
2. Cold boot LAN: provisioning lub połączenie z zapisaną siecią, HTTP UI, **brak** aktywnych HA/OTA/URL fetch.
3. Rotacja `storage` z SD; upload do albumów przez panel; przyciski E1004 jak w trybie A.
4. `make test-host`, `make test-webapp`, `make test-process-cli`, `make format-check` zielone; testy kontraktu dla `CONFIG_RAMKA_LAN`.
5. Ręcznie na E1004: WiFi, panel, upload, wyświetlenie `.epdgz`.

## Czego NIE robimy

- Zmiana domyślnego buildu E1004 na LAN (offline zostaje default).
- URL rotation, HA, AI, OTA sieciowe, cert pinning do chmury.
- JPEG z SD na chipie; macierz wszystkich płytek w CI.
- Remap przycisków lewo=poprzednie (osobna zmiana UX).

## Podejście do implementacji

Wprowadzić makro pomocnicze (np. `CONFIG_RAMKA_LAN_PRODUCT`) lub konsekwentne użycie `CONFIG_RAMKA_LAN` w `ramka_wake_network.c`, `CMakeLists.txt` (osobna lista `SOURCES_LAN` vs pełna sieć), `main.c`. Wyciąć cloud moduły przy LAN tak jak przy offline. Webapp: kontrakt LAN (`showsLanPanels` / rozszerzenie `offlineUiContract`) — ukryć cloud, zostawić galerię i ustawienia lokalne. `build.py`: profil `lan` dla webapp + opcjonalnie drugi sdkconfig defaults.

## Krytyczne szczegóły

- **E1004 SPI:** unikać równoległego WiFi retry + ciężkiego odczytu SD podczas odświeżania panelu (jak offline).
- **Dwa profile `!OFFLINE`:** `LAN=y` (produkt B) vs `LAN=n` (upstream w fork — zostawić dla dev, nie promować w docs).

---

## Faza 1: Makra sieci i CMake (LAN bez HA/OTA)

### Wymagane zmiany

#### 1. `ramka_wake_network.c`

**Cel:** `ramka_cold_boot_uses_network()` → true tylko gdy `CONFIG_RAMKA_LAN` (lub `!OFFLINE && LAN`). `ramka_wake_needs_wifi()` bez HA/daily OTA w LAN; URL fetch zawsze false w LAN.

#### 2. `main/CMakeLists.txt`

**Cel:** Przy `CONFIG_RAMKA_LAN`: linkować `http_server.c`, WiFi stack; **nie** linkować `ha_integration.c`, `ota_manager.c`, `cert_pin.c`. Przy `!OFFLINE && !LAN` — pełna lista upstream (dev).

#### 3. Host tests

**Cel:** `host_tests` — kontrakt CMake / stub `CONFIG_RAMKA_LAN=1` analogicznie do offline tests.

### Kryteria sukcesu

- Automatyczne: `make test-host`, `scripts/test_ramka_offline_cmake.py` rozszerzone o LAN.
- Ręczne: build firmware z overlay LAN kompiluje się bez undefined refs HA/OTA.

---

## Faza 2: Cold boot i provisioning (LAN)

### Wymagane zmiany

#### 1. `main.c`

**Cel:** Ścieżka interactive boot dla LAN = WiFi init + provisioning + `http_server_init` + mDNS; bez `startup_online_work` dla URL/HA/OTA (guard `CONFIG_RAMKA_LAN`).

#### 2. `config_manager` / defaults

**Cel:** W LAN wymusić `rotation_mode = storage` w NVS defaults; ignorować URL/HA/AI klucze (jak offline getters).

#### 3. Splash / OOBE

**Cel:** QR provisioning tylko w LAN (nie w offline); bez ekranów OTA/HA.

### Kryteria sukcesu

- Ręczne: cold boot LAN → AP lub connect; log bez init HA/OTA; offline build bez regresji.

---

## Faza 3: HTTP API — surface LAN

### Wymagane zmiany

#### 1. `http_server.c`

**Cel:** Trasy upload, galeria, config lokalny, rotate — dostępne. Trasy / zachowania URL fetch, HA proxy, HTTPS OTA — wyłączone w LAN (`#if !CONFIG_RAMKA_LAN` lub wspólne z offline tam gdzie już jest).

#### 2. Stuby

**Cel:** Rozszerzyć `ramka_offline_stubs.c` lub osobny plik stubów dla brakujących symboli HA/OTA w LAN.

### Kryteria sukcesu

- Automatyczne: `make test-host` (jeśli dodane testy routingu konfiguracyjne).
- Ręczne: `curl`/przeglądarka — config bez pól cloud; upload działa.

---

## Faza 4: Webapp LAN i build

### Wymagane zmiany

#### 1. UI contract

**Plik:** `webapp/src/utils/offlineUiContract.js`, komponenty Settings / router.

**Cel:** Tryb LAN pokazuje panele lokalne + galerię; ukrywa URL/HA/AI/OTA jak offline.

#### 2. Embed

**Plik:** `main/CMakeLists.txt` — zestaw gzip dla LAN (pełniejszy niż offline, mniejszy niż production).

#### 3. `build.py`

**Cel:** Flaga `--product lan` lub osobny sdkconfig defaults suffix; `npm run build:lan` dla E1004 LAN.

#### 4. CI (opcjonalnie)

**Cel:** Drugi job firmware LAN lub build tylko na tag — **poza** domyślnym CI E1004 offline.

### Kryteria sukcesu

- `make test-webapp`; rozmiar bundla LAN między offline a full.
- Ręczne: embed w firmware LAN ładuje panel w przeglądarce.

---

## Faza 5: Dokumentacja i akceptacja E1004

### Wymagane zmiany

- `docs/DEV.md`, `README.md`, `WYMAGANIA.md` §10 — jak zbudować/wgrać LAN; domyślny nadal offline.
- `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004.lan` (nazwa finalna w impl).

### Kryteria sukcesu

- Ręczne **5.2-LAN**: flash, WiFi, panel, upload `.epdgz` lub gotowy plik, rotacja, brak połączenia do cloud API.

---

## Postęp

> `- [ ]` oczekujące, `- [x]` wykonane. Commit sha po kroku.

### Faza 1

#### Automatyczne

- [x] 1.1 `make test-host` — dc2d9b1
- [x] 1.2 `make format-check` — dc2d9b1

#### Ręczne

- [x] 1.3 Kompilacja firmware z overlay LAN — dc2d9b1

### Faza 2

#### Automatyczne

- [x] 2.1 `make test-host` — 8688437

#### Ręczne

- [x] 2.2 Cold boot LAN bez HA/OTA w logu — 8688437

### Faza 3

#### Automatyczne

- [ ] 3.1 `make test-host`

#### Ręczne

- [x] 3.3 Upload + config API w LAN — a27b5f5

### Faza 4

#### Automatyczne

- [x] 4.1 `make test-webapp` — 53c905b
- [x] 4.2 `npm run build:lan` — 53c905b

#### Ręczne

- [x] 4.3 Panel ładuje się z embedu — 53c905b

### Faza 5

#### Automatyczne

- [x] 5.1 pełny zestaw testów CI lokalnie — aef453c

#### Ręczne

- [x] 5.2-LAN Akceptacja na E1004 — aef453c