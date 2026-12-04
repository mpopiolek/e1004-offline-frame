---
date: 2026-12-04T11:54:47+01:00
researcher: mpopiolek
git_commit: c7a1aa7320cb19468c2706e0c542fbb0519d3db7
branch: master
repository: ramka
topic: "Map codebase to WYMAGANIA.md offline SD slimdown (cut/keep/scale/build)"
tags: [research, codebase, offline, sd-card, url-fetch, ha, ota, ai, image-processor, build]
status: complete
last_updated: 2026-12-04
last_updated_by: Auto
last_updated_note: "Gap fill: MVP §9 optional surfaces, Mode A cold-boot WiFi/HTTP keep-vs-cut, PhotoPainter defaults, process-cli epdgz"
---

# Research: Map codebase to WYMAGANIA.md offline SD slimdown

**Date**: 2026-12-04T11:54:47+01:00
**Researcher**: mpopiolek
**Git Commit**: c7a1aa7320cb19468c2706e0c542fbb0519d3db7
**Branch**: master
**Repository**: ramka

## Research Question

Na podstawie `WYMAGANIA.md`: mapa cięć i zachowania (cut / keep / skalowanie / build) pod dokument plan-ready dla `/10x-plan` — tryb offline z kartą SD, bez URL / HA / AI / OTA sieciowego.

## Summary

Upstream już ma ścieżkę **storage-only** przy deep-sleep wake: WiFi włącza się tylko dla URL, HA albo dziennego OTA (`main/main.c:489-515`). Domyślny `rotation_mode` przy SD to `storage` (`main/config_manager.c:174-177`).

Największe cięcia firmware: `utils.c` (fetch URL ~900 linii), `ha_integration.c`, `ota_manager.c` + API, `cert_pin.c`, gałęzie sieci w `main.c` / `config_apply.c` / `config_manager.c`, plus UI w `SettingsPanel.vue` / `OtaUpdate.vue` / AI w `ImageUpload.vue`.

**Krytyczna luka względem MVP w WYMAGANIA §9.1:** rotacja z SD (`display_manager_rotate_from_storage`) wybiera tylko `.bmp` / `.png` / `.epdgz` — **nie `.jpg`/`.jpeg`** (`main/display_manager.c:770-771`). JPEG z karty wymaga dziś web upload → `.epdgz` albo osobnej ścieżki przez `display_flow_stream_file` + `image_processor`.

**Skalowanie (korekta WYMAGANIA §5.1):** aktualny firmware **nie** robi auto-obrotu po `height > width`. Ścieżka `image_processor` to cover/fit bez rotate treści po aspekcie (= bliżej **R2**); EXIF Orientation na urządzeniu **nie** jest czytany.

**Build:** brak istniejącego `CONFIG_OFFLINE`; board wybierany Kconfig + `build.py`. Pierwszy kandydat MVP: `waveshare_photopainter_73` (default w Kconfig, SDIO SD). Rekomendacja: Kconfig firmware + fizyczne wycięcie sekcji webapp.

## Detailed Findings

### 1. Cut map (URL / HA / AI / OTA / companion / cert / backoff)

| Feature | Entry / key locations | Cut method |
|---------|----------------------|------------|
| URL rotation + HTTP fetch | `main/utils.c:209-1105`, `trigger_image_rotation` URL branch `1120-1148`; wake gate `main/main.c:491-555` | Delete/stub fetch; force `ROTATION_MODE_STORAGE` |
| Companion headers / Downloads | `utils.c` X-Post-Rotate / save_downloaded; Settings UI checkbox | Drop with URL path |
| Home Assistant | `main/ha_integration.c`; call sites `main.c`, `power_manager.c`, `http_server.c`, `ota_manager.c` | Remove from `CMakeLists.txt` + stub `ha_is_configured()=false` |
| Network OTA | `main/ota_manager.c`, `ota_policy.c`; API `http_server.c:1853-1959`; `OtaUpdate.vue` | `#ifdef` or delete; keep USB flash |
| Cert pin / Bearer / custom headers | `cert_pin.c`; `config_apply.c:399-470`; `utils.c` fetch headers | Delete with URL |
| network_backoff | `network_backoff.c`, `wake_policy.c`, `power_manager_record_network_wake` | Noop when no URL/HA wakes |
| AI keys + UI | NVS/`config_manager` keys; `SettingsPanel.vue` AI tab; `ImageUpload.vue` AI dialog | Delete keys + UI (device never calls APIs) |
| Settings Auto Rotate URL / HA | `SettingsPanel.vue` ~850-1034 | Delete tabs/fields; rebuild embedded gzip |

**Hard deps if cut partially:** `esp_http_client` still needed if HA or OTA kept. Boards without persistent storage default to URL (`config_manager.c:177`) — offline fork must never select URL.

**Top cut files:** `utils.c` (fetch), `ha_integration.c`, `ota_manager.c`, `cert_pin.c`, `main.c` network branches, `config_apply.c` / `config_manager.c` dead keys, webapp Settings/OTA/AI, `main/CMakeLists.txt` SRCS + `esp_https_ota`.

### 2. Keep path (Mode A offline + Mode B LAN sketch)

**Offline display from SD (Mode A wake):**

```
app_main → storage_init → config_manager_init → …
  → WAKEUP_SOURCE_TIMER|ROTATE_BUTTON
  → deep_sleep_wake_main
  → (skip WiFi if storage && !HA && !OTA due)   [main.c:489-515]
  → trigger_image_rotation → display_manager_rotate_from_storage
  → album_manager enabled albums → rotate_random|sequential
  → display_manager_show_image (.bmp/.png/.epdgz)
  → power_manager_enter_sleep
```

| Keep area | Key files |
|-----------|-----------|
| Storage / albums | `storage.c`, `album_manager.c`, `album_name.c`, `components/sdcard/` |
| Rotation storage | `display_manager.c:846-905`, `image_pick.c`, `utils.c:1148` storage branch |
| Image quality (stream path) | `image_processor.c`, `png_decoder.c`, `jpeg_header.c`, `color_palette.c`, `processing_settings.c`, `display_flow.c` |
| Power / buttons | `power_manager.c`, `wake_policy.c`, `main.c` `button_task` (~334-421): wake / rotate / clear |
| RTC / sensors | `rtc_clock.c`, board_hal RTC + SHT* drivers (optional for cron) |
| Cron schedule | `cron.c`, `power_manager` wake target |

**Mode B (LAN) separable from cuts:** keep `wifi_manager`, `http_server` (minus OTA/trust-cert/URL fields), `http_upload` / `image_routes`, gallery upload, HTTP Basic (`http_auth.c`), mDNS. Drop only URL/HA/AI/OTA surfaces.

**WiFi vs SD photos:** WiFi **nie** blokuje rotacji storage na timer/rotate wake, o ile HA i auto OTA są wyłączone. Cold boot / BOOT wake nadal startuje ścieżkę online (`startup_online_work` HA+OTA) — do uproszczenia w Mode A.

### 3. Skalowanie portretów + EXIF

| Path | Behavior | EXIF |
|------|----------|------|
| `image_processor` (streamed JPEG/PNG) | Cover (default) lub fit; 90° tylko gdy `display_orientation` ≠ native panel — **nie** po aspekcie zdjęcia (`image_processor.c:508-517`, `579-612`) | Brak (`jpeg_header.c` tylko SOF) |
| SD `show_image` / `GUI_PNGfile` | 1:1 blit; Paint 0°/180° only; brak cover/fit | Brak |

Mapa R1–R4:

| Opcja | Stan w kodzie | Effort |
|-------|---------------|--------|
| R1 (aspect-rotate + cover) | **Nie** w firmware; testy pipeline zakładają odwrotnie | Medium–hard |
| R2 (cover bez rotate treści) | **Default** na `image_processor` | Done (stream) |
| R3 (fit) | `SCALE_MODE_FIT` istnieje | Low (stream); medium jeśli SD raw PNG |
| R4 (ustawienie usera) | Partial: orientation + scaleMode + upload bake do `.epdgz` | Low via web; medium for raw SD JPEG |

**WYMAGANIA §5.1 opisuje stare/inne zachowanie** — plan powinien traktować §5.1 jako do aktualizacji, nie jako current upstream.

### 4. Build / CONFIG / płytki / process-cli

| Mechanism | Notes |
|-----------|-------|
| `build.py` | Kroki: webapp → splash (process-cli) → firmware; board arg |
| Board select | `components/board_hal/Kconfig` `BOARD_TYPE`; defaults `boards/sdkconfig.defaults.*` |
| `CONFIG_HAS_SDCARD` | Via `SDCARD_DRIVER_SDIO`/`SPI` selects; used in board drivers |
| `USE_INTERNAL_FLASH_STORAGE` | LittleFS; default y na wielu Seeed |
| Feature flags URL/HA/AI/OTA | **Brak** — dziś zawsze w `main/CMakeLists.txt` SRCS |
| Embedded UI | `EMBED_FILES` gzip webapp w `main/CMakeLists.txt:89` — rebuild po cięciu UI |

Płytki vs WYMAGANIA §6:

| Board id | SD | MVP note |
|----------|----|----------|
| `waveshare_photopainter_73` | SDIO | **Rekomendowany pierwszy** (Kconfig default) |
| `seeedstudio_reterminal_e1002/3/4` | SPI + flash | OK SD; E1003 duży panel |
| `m5stack_m5paper_v11` | SPI | Osobny target ESP32 |
| `seeedstudio_xiao_ee0x` | flash only | Poza „tylko SD” |

**process-cli:** potrzebny do splash w `build.py`; opcjonalny do lokalnego BMP/EPDGZ. **Nie** wymagany runtime jeśli JPEG pójdzie przez `image_processor` na urządzeniu — ale dziś SD rotate **nie** bierze JPEG, więc bez zmian kodu process-cli/web upload są praktycznie wymagane do zdjęć z telefonu.

**Cut strategy recommendation:** `CONFIG_RAMKA_OFFLINE` (lub podobne) na firmware stubs + usunięcie plików/sekcji; **fizyczne** wycięcie webapp (mniejszy gzip); nie polegać na sync upstream bez flag.

## Code References

- `WYMAGANIA.md` — źródło wymagań keep/cut/MVP
- `main/main.c:459-649` — deep sleep wake, WiFi gating, HA/OTA coupling
- `main/main.c:334-421` — button task (rotate/clear/WiFi hold)
- `main/main.c:688-855` — boot init order, wake dispatch
- `main/utils.c:1120-1148` — `trigger_image_rotation` URL vs storage
- `main/display_manager.c:770-771,846-905` — SD extensions + rotate_from_storage
- `main/config_manager.c:174-177` — default rotation_mode
- `main/image_processor.c:508-517,579-612` — orientation + cover/fit
- `main/CMakeLists.txt:1-90` — compile list + network deps
- `components/board_hal/Kconfig` — board + storage flags
- `boards/boards.json` — human board catalog
- `build.py` — webapp/splash/firmware pipeline
- `webapp/src/components/SettingsPanel.vue` — URL/HA/AI settings surface

## Architecture Insights

1. **Choke point cięcia sieci:** `trigger_image_rotation` + warunek WiFi w `deep_sleep_wake_main` — storage-only już prawie Mode A.
2. **Dwie ścieżki obrazu** (processor vs GUI blit) — MVP „JPEG z SD” to świadoma decyzja implementacyjna, nie tylko usuwanie URL.
3. **HA/OTA oplatają wake** — samo wyłączenie URL nie wystarczy; trzeba wyciąć HA notify/veto i daily OTA, inaczej WiFi wraca na wake.
4. **AI jest głównie webapp** — firmware tylko przechowuje klucze.
5. **Brak feature-flagów** — dziś cięcie = CMake + kod + rebuild UI.

## Historical Context (from prior changes)

Brak wcześniejszych `context/changes/**/research.md` / archive — pierwsza zmiana w tym repo.

## Related Research

Brak.

## Open Questions

1. ~~MVP = Tryb A vs B~~ → **MVP Tryb A (SD)**. Tryb B później.
2. ~~JPEG z SD~~ → **wymagać `.epdgz` z PC (`process-cli`)**. Duże JPEG (~5 MB) poza MVP na urządzeniu.
3. Skalowanie: zaktualizować WYMAGANIA do **R2** (obecne) czy celować w R1/R3/R4? (dla preprocess PC mniej krytyczne)
4. EXIF Orientation offline na urządzeniu — N/A w MVP (EXIF/orientacja w process-cli na PC).
5. Pierwsza płytka: potwierdzić **PhotoPainter 7.3**?
6. Cięcie: nowy `CONFIG_RAMKA_OFFLINE` vs twarde usunięcie plików?
7. ~~process-cli~~ → **zostaje** (splash/build + pipeline użytkownika). Wyciąć tylko companion `--serve` URL jeśli zbędny.

## Plan hooks (dla `/10x-plan`)

Sugerowana kolejność etapów:

1. Decyzje z Open Questions (A/B, JPEG path, R*, board, ifdef vs delete).
2. Force storage-only + wyciąć URL fetch / cert / bearer / Downloads.
3. Wyciąć HA + network OTA + backoff zależności; uprościć `deep_sleep_wake_main` i cold-boot online work.
4. Obciąć webapp (URL/HA/AI/OTA) + rebuild embed; ewentualnie gate Mode B HTTP.
5. Domknąć MVP JPEG-from-SD (jeśli wybrano) przez stream path.
6. Build/docs dla wybranej płytki; kryteria akceptacji z WYMAGANIA §9.

## Follow-up Research 2026-12-04T12:48+01:00

Gap fill for planning: WYMAGANIA §9 / Mode A·B / R1–R4 / §6 board; Mode A cold-boot HTTP·WiFi·webapp surfaces; PhotoPainter 7.3 defaults; process-cli epdgz entry points.

### 1. WYMAGANIA acceptance vs optional

**Mode A vs B** (`WYMAGANIA.md:20-27`): A = offline no WiFi, SD + buttons (target/minimal). B = LAN web/upload only, no URL/HA/AI/network OTA (optional extended). Default rotation: `storage`.

**§9 MVP acceptance** (`WYMAGANIA.md:172-179`):
1. Flash + SD album JPEG/PNG → show photos without WiFi
2. Rotate button next image; clear where hardware has it
3. Deep sleep; wake by button or rotation timer (when time known)
4. Build has no active URL fetch / HA / AI / network OTA
5. Local JPEG/PNG quality ≈ upstream (dither + palette)
6. README: SD layout + supported boards

**Explicitly optional / deferred**
- Mode B LAN panel, gallery upload, HTTP Basic, local REST (`WYMAGANIA.md:25`, `58-64`, `69`)
- Always-on (vs default deep sleep) (`WYMAGANIA.md:52-53`)
- Cron when no clock (`WYMAGANIA.md:47`, `97`)
- R1–R4 + EXIF offline (`WYMAGANIA.md:123-135`, `185-187`)
- process-cli / PC BMP·EPDGZ (`WYMAGANIA.md:188`) — **locked keep** in `change.md`
- First board among PhotoPainter / reTerminal / M5Paper (`WYMAGANIA.md:189`)
- `#ifdef` vs hard delete (`WYMAGANIA.md:190`)
- Out of scope §8: mobile UI, own photo server, HA, AI, M5Paper touch, rewrite (`WYMAGANIA.md:161-168`)

**Tension with locked MVP:** §9.1 still says JPEG/PNG on SD; `change.md` locks PC `process-cli` → `.epdgz` only (no large JPEG on device). Firmware SD rotate already accepts `.bmp`/`.png`/`.epdgz`, not `.jpg` (`main/display_manager.c:770-771`).

### 2. Mode A: cold boot / BOOT hold surfaces (keep vs cut)

Cold boot and `WAKEUP_SOURCE_BOOT_BUTTON` both fall through to the **interactive always-on path** (`main/main.c:857-864` → `867+`). Timer/rotate wake stays on the short `deep_sleep_wake_main` path (already researched).

| Surface | Where | Mode A decision |
|---------|-------|-----------------|
| `wifi_manager_init` + connect + `keep_reconnecting` | `main.c:867`, `943-953` | Cut for Mode A cold boot (today unconditional) |
| Unprovisioned: AP + captive portal webapp | `main.c:870-940`, `wifi_provisioning.c` | Cut or Mode-B-only; `wifi.txt` also Mode B (`WYMAGANIA.md:69`) |
| `http_server_init` + `set_ready` always | `main.c:976-977` | Cut for Mode A; today always-on on interactive boot |
| mDNS | `main.c:962-971` | Cut with HTTP/WiFi |
| `startup_online_work` (log URL, HA notify, delay, OTA) | `main.c:247-289`, call `981-986` | Cut entirely for Mode A |
| `late_wifi_task` → same online work | `main.c:308-331` | Cut with WiFi |
| BOOT hold 5s → `forget_wifi_and_reprovision` | `main.c:221`, `360-364`, `227-239` | Cut or Mode-B-only |
| Short BOOT press = sleep-timer reset | `main.c:368-370` | Keep (local power) |
| KEY rotate + CLEAR (NC on PhotoPainter) | `main.c:379-415`; clear pin NC `board_waveshare_photopainter_73.h:14` | Keep rotate; clear N/A on this board |
| Embedded full webapp (provision + main) | provisioning + `http_server` | Mode B later; Mode A can omit serve |
| `ensure_http_server_running` on deep-sleep wake | `main.c:428-439`, `559-561`, `636-640` | Only HA/config window today; disappears when HA/URL cut |

**Assumption to break:** interactive boot treats HTTP+WiFi as always-on, not optional Mode B.

### 3. PhotoPainter 7.3 board defaults

- Catalog: SDIO SD, 7.3" 6-color, **800×480**, wake = BOOT (`boards/boards.json:2-9`)
- Kconfig **default board**; selects SDIO + AXP2101 + SHTC3 + PCF85063 + ED2208-GCA (`components/board_hal/Kconfig:5-19`)
- Board sdkconfig: driver + 16MB flash (`boards/sdkconfig.defaults.waveshare_photopainter_73:1-6`)
- SDIO 4-bit pins, mount `/storage` (`board_waveshare_photopainter_73.h:27-33`; `driver_waveshare_photopainter_73.c:71-86`)
- Panel: `epaper_panel_7in3_spectra6`, EPD 800×480 (`driver_ed2208_gca.c:27-28`, `419-425`; listed `driver_waveshare_photopainter_73.c:270-272`)
- Storage: `USE_INTERNAL_FLASH_STORAGE` default **n** for this board (`Kconfig:125-128`) → SD primary via `HAS_SDCARD` (`components/sdcard/Kconfig:1-15`); fallback LittleFS/MemFS in `storage.c` only if SD missing
- Buttons: BOOT wake GPIO0, rotate GPIO4, **CLEAR = NC** (`board_waveshare_photopainter_73.h:11-14`) — §9.2 clear is N/A here
- Display rotation default 180° (`board_waveshare_photopainter_73.h:47`)

### 4. process-cli epdgz entry points (user path)

- Cmd: `photoframe-process` / `node cli.js` (`process-cli/README.md:44-56`)
- Default `--format epdgz` (`cli.js:775`; README:150-151, 211-213)
- Offline MVP-friendly: `photoframe-process input.jpg -o out/` or album dir; optional `-d 800x480`, `--orientation`, `--scale-mode cover|fit`, `--auto-orient`, `--device-config <export.json>` (no live frame)
- Avoid for Mode A MVP: `--upload`, `--direct`, `--serve` / `--serve-format` (need LAN / URL rotation)
- Pipeline sketch: load → EXIF → rotate → resize → tone → dither → `.epdgz` (+ thumb `.jpg`) (`README.md:219-221`)

### Open product decisions still visible (code vs WYMAGANIA)

1. **§9.1 JPEG/PNG wording vs locked `.epdgz`-only** — update acceptance or keep PNG/BMP as bonus on-device.
2. **PhotoPainter as first board** — still open in `WYMAGANIA.md:189` / research Q5; code default already PhotoPainter.
3. **R1–R4 / EXIF** — largely moot if PC preprocess; still open if any on-device PNG path remains.
4. **Cold-boot WiFi/HTTP/provisioning/webapp** — still always-on in code; Mode A must decide cut vs leave dormant for Mode B.
5. **BOOT-hold reprovision** — product: remove vs Mode-B-only.
6. **`CONFIG_…` vs hard delete** — still open (`WYMAGANIA.md:190`).
7. **`--serve` companion** — cut with URL mode? (research Q7).
8. **§9.2 clear button** — PhotoPainter has no CLEAR; acceptance must be board-conditional.
