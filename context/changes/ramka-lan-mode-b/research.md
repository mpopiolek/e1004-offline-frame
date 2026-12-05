---
topic: CONFIG_RAMKA_LAN / tryb B na fork ramka (E1004)
researcher: agent
date: 2026-12-05
---

## Pytanie

Co już jest w repo pod tryb B (LAN), a co trzeba zbudować, żeby na E1004 mieć WiFi + panel lokalny bez powrotu do pełnego upstream (URL/HA/AI/HTTPS OTA)?

## Stan Kconfig i makr

| Symbol | Domyślnie (fork) | Rola |
|--------|------------------|------|
| `CONFIG_RAMKA_OFFLINE` | `y` (E1004 defaults) | Brak WiFi/HTTP na cold boot; rotation tylko SD |
| `CONFIG_RAMKA_LAN` | `n`, `depends on !RAMKA_OFFLINE` | Opisane jako WiFi + HTTP + provisioning + gallery |

**Luka (impl-review F7):** `CONFIG_RAMKA_LAN` **nie jest czytane w C**. Wszystkie gate’y to `#if CONFIG_RAMKA_OFFLINE` / `#if !CONFIG_RAMKA_OFFLINE`. Wyłączenie offline (`OFFLINE=n`) **włącza cały upstream**: `http_server.c`, `ha_integration.c`, `ota_manager.c`, `cert_pin.c`, WiFi na cold boot (`ramka_cold_boot_uses_network()` → `true`).

Plik choke-pointów: `main/ramka_wake_network.c` — trzy funkcje sterują wake WiFi, URL fetch i interactive boot.

## Firmware — co wraca przy `OFFLINE=n`

`main/CMakeLists.txt`:

- `SOURCES_NETWORK`: `http_server.c`, `ha_integration.c`, `ota_manager.c`, `cert_pin.c`
- `PRIV_REQUIRES`: m.in. `esp_https_ota`, `esp_http_client` (część już obcięta dla offline w core)

`main/main.c` (~920+): pełna ścieżka `wifi_manager_init`, provisioning AP, `http_server_init`, HA, OTA defer, SNTP itd.

## Webapp

- `npm run build:lan` → `vite build --mode lan`, `.env.lan` ustawia `VITE_RAMKA_LAN=true`.
- `ramkaBuildMode.js` — flagi `isRamkaLanBuild` / `isRamkaOfflineBuild`.
- `offlineUiContract.js` — `showsOnlinePanels()` patrzy **tylko** na `VITE_RAMKA_OFFLINE`, nie na LAN; tryb LAN nie ma dziś osobnego kontraktu UI (URL/HA/OTA mogą nadal wejść do bundla przy pełnym `vite build`).
- `build.py` — offline webapp tylko dla board `seeedstudio_reterminal_e1004`; **brak** gałęzi `build:lan`.

## Wymagania produktowe (WYMAGANIA §2, §3.4, §9)

Tryb B ma:

- Panel w LAN, galeria / upload, ustawienia lokalne (orientacja, paleta, rotacja, sen), opcjonalne Basic auth.
- **Nadal bez:** URL rotation, HA, AI, OTA sieciowego.
- Rotacja domyślnie `storage`; zdjęcia `.epdgz` z SD (+ ewentualnie upload do storage).

## Ryzyko E1004

Współdzielony SPI panel + SD (`board_seeedstudio_reterminal_e1004.h`); auto light sleep wyłączone na boardzie. Tryb LAN = WiFi + odczyt SD — utrzymać ten sam wzorzec co offline (bez dodatkowego ruchu sieciowego w trakcie `display_manager_show_image`).

## Odnośniki do kodu

| Obszar | Pliki |
|--------|--------|
| Makra sieci | `main/ramka_wake_network.c`, `.h` |
| Boot / WiFi | `main/main.c`, `main/wifi_provisioning.c` |
| HTTP API | `main/http_server.c` (duży; wiele tras LAN-only vs cloud) |
| CMake | `main/CMakeLists.txt`, `main/Kconfig.projbuild` |
| Stuby offline | `main/ramka_offline_stubs.c` |
| Webapp flagi | `webapp/src/utils/ramkaBuildMode.js`, `offlineUiContract.js` |
| Build | `build.py`, `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004` |
| Dokumentacja | `WYMAGANIA.md` §10, `docs/DEV.md` |

## Wnioski

1. **Sam `CONFIG_RAMKA_LAN=y` bez refactoru nie daje trybu B** — daje prawie pełny upstream przy `OFFLINE=n`.
2. Potrzebny **trzeci profil logiczny**: `!OFFLINE && LAN` = produkt LAN (WiFi + HTTP lokalny, bez HA/OTA/URL).
3. Profil `!OFFLINE && !LAN` może zostać jako „upstream w fork” (dev); w CI forka opcjonalny drugi artefakt tylko dla LAN.
4. Webapp LAN to **średni bundle** (więcej niż offline, mniej niż full): te same cięcia co offline dla URL/HA/AI/OTA, plus panele lokalne i upload.