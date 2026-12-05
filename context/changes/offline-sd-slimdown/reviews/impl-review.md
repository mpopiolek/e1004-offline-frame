<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Plan implementacji Offline SD slimdown

- **Plan**: context/changes/offline-sd-slimdown/plan.md
- **Scope**: Phases 1, 2, 4 of 5 (fully checked phases; phase 3 has open manual 3.3; phase 5 is incomplete)
- **Date**: 2026-12-05
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical 5 warnings 3 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | WARNING |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | WARNING |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

## Findings

### F1 — CI embeds the full LAN webapp into E1004 firmware

- **Severity**: ⚠️ WARNING
- **Impact**: 🔬 HIGH — architectural stakes; think carefully before deciding
- **Dimension**: Plan Adherence
- **Location**: .github/workflows/build.yml:43
- **Detail**: Phase 4 contract is that an offline build must not ship `openai_api_key` / `ha_url` / Settings / OTA. `build.py` only runs `npm run build:offline` when `--board seeedstudio_reterminal_e1004`. CI runs `python3 build.py --step webapp` with the default board `waveshare_photopainter_73`, uploads `main/webapp/`, and the E1004 firmware job downloads that artifact. Local `./build.py --board seeedstudio_reterminal_e1004` is correct; a local `npm run build:offline` produced `index.js` 205.90 kB with no `openai_api_key` / `ha_url`. CI firmware would still embed the full LAN UI.
- **Fix A ⭐ Recommended**: Default `--board` in this fork to `seeedstudio_reterminal_e1004` (and pass it explicitly in CI)
  - Strength: One source of truth; `build.py --step webapp` and CI both produce the offline bundle this fork ships.
  - Tradeoff: Anyone invoking `build.py` without `--board` no longer gets Waveshare Photopainter 7.3.
  - Confidence: HIGH — `scripts/ci_boards.py` already allowlists only E1004; Kconfig overlay already sets OFFLINE=y for that board.
  - Blind spot: Whether any remaining docs/scripts still assume the Waveshare default.
- **Fix B**: Only change CI to `python3 build.py --board seeedstudio_reterminal_e1004 --step webapp`
  - Strength: Narrower diff; leaves `build.py` default untouched.
  - Tradeoff: Local `python build.py --step webapp` still builds the LAN bundle and can be copied into firmware by mistake.
  - Confidence: HIGH — matches the existing `board == e1004` branch in `build_webapp()`.
  - Blind spot: Other callers of `--step webapp` without `--board`.
- **Decision**: FIXED via Fix A

### F2 — Offline firmware still compiles URL HTTP fetch and always links esp_http_client

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Plan Adherence
- **Location**: main/CMakeLists.txt:76
- **Detail**: Phase 1 required excluding URL-fetch fragments of `utils.c` and linking `esp_http_client` only for LAN. `esp_https_ota` is correctly dropped offline, and `ha_integration.c` / `ota_manager.c` / `cert_pin.c` are stubbed. `utils.c` stays in `SOURCES_CORE` with live `esp_http_client_init` at utils.c:349 and :659. `PRIV_REQUIRES` always includes `esp_http_client`, `esp_http_server`, `esp_wifi`, `esp-tls`, `mdns`. Runtime rotation is gated (`ramka_rotation_fetches_url` is compile-false offline), so this is a binary/link-set drift, not a live URL fetch.
- **Fix**: Under `CONFIG_RAMKA_OFFLINE`, drop `esp_http_client` from `PRIV_REQUIRES` and wrap or split the URL-fetch helpers in `utils.c` so they are not compiled.
  - Strength: Matches the phase 1 CMake contract and shrinks the offline image.
  - Tradeoff: Needs a small split/ifdef of `utils.c`; host tests that compile LAN helpers stay on the LAN binary.
  - Confidence: HIGH — the same pattern already excludes `SOURCES_NETWORK` and `esp_https_ota`.
  - Blind spot: Other `SOURCES_CORE` files that still call `esp_http_client_*` (for example `http_upload.c`).
- **Decision**: FIXED

### F3 — Offline http_server still registers upload, albums, and factory-reset routes

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Architecture
- **Location**: main/http_server.c:2473
- **Detail**: Phase 4 cut OTA / trust-certificate / extra JS assets and omitted URL/HA/AI fields from config JSON. `/api/upload`, `/api/albums`, `/api/config` POST, format-storage, and factory-reset stay registered. `http_server.c` remains in `SOURCES_CORE`. Phase 3 skips `http_server_init` via `ramka_cold_boot_uses_network()`, so the map is dead at runtime on the offline path — but the module boundary is still “full LAN server, some routes ifdef’d”.
- **Fix A ⭐ Recommended**: Do not compile `http_server.c` offline; stub `http_server_init` / `http_server_stop` as no-ops (same pattern as `ramka_offline_stubs.c`)
  - Strength: Matches “MVP offline server may not start at all” and removes destructive routes from the binary.
  - Tradeoff: LAN later has to re-enable the whole file; slightly larger stub surface.
  - Confidence: HIGH — phase 3 already never calls init; stubs already exist for HA/OTA.
  - Blind spot: Any remaining call site that assumes a live server besides `http_server_init`.
- **Fix B**: Keep the file; wrap remaining LAN/upload/gallery/destructive routes in `#if !CONFIG_RAMKA_OFFLINE`
  - Strength: Smaller behavioral change; HTTP shell can stay for a later LAN build.
  - Tradeoff: Offline binary still links `esp_http_server` and a large C file; easy to miss a route.
  - Confidence: MEDIUM — the current OTA/trust ifdefs already show routes get missed (upload was left).
  - Blind spot: Whether a future LAN MVP wants those routes on day one.
- **Decision**: FIXED via Fix A

### F4 — Offline UI swap keys on Vite `--mode`, not `VITE_RAMKA_OFFLINE`

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: webapp/vite.config.js:93
- **Detail**: Phase 4 success command is `npm run build` with `VITE_RAMKA_OFFLINE=true`. `offlineProductResolves` returns the slim shell only when `mode === "offline"`. `isRamkaOfflineBuild()` is unused by views. `build:offline` and `build.py --board e1004` do the right thing (`vite build --mode offline` loads `.env.offline`). Following the plan command literally (`VITE_RAMKA_OFFLINE=true npm run build`) still ships Settings/OTA/upload.
- **Fix**: Treat `VITE_RAMKA_OFFLINE=true` the same as `--mode offline` in `offlineProductResolves` (or call `isRamkaOfflineBuild()` from the plugin).
- **Decision**: FIXED

### F5 — USB-powered offline boot still registers hourly SNTP with no network stack

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: main/main.c:847
- **Detail**: `periodic_tasks_init` + `periodic_tasks_register(SNTP_TASK_NAME, sntp_sync_periodic_callback, …)` run in `app_main` before the offline/LAN split. USB-powered frames stay awake (`power_manager.c` active-rotation path). After the hourly check, `sntp_sync_periodic_callback` calls `esp_sntp_init()` with no `esp_netif` / WiFi. Phase 3 skips WiFi/HTTP but did not gate SNTP; this sits in shared boot used by the completed-phase firmware cut.
- **Fix**: Skip `periodic_tasks_register(SNTP_TASK_NAME, …)` under `CONFIG_RAMKA_OFFLINE` (or no-op the callback when `!ramka_cold_boot_uses_network()`).
  - Strength: Removes the only remaining scheduled network call on USB-powered offline devices.
  - Tradeoff: Offline USB sessions will not correct the clock; RTC-less boards keep the internal clock.
  - Confidence: HIGH — offline already returns before `wifi_manager_init`.
  - Blind spot: Whether any other periodic task (besides OTA, already stubbed) still needs the hourly timer.
- **Decision**: FIXED

### F6 — BOOT-hold still restarts into WiFi setup instead of a no-op

- **Severity**: 💬 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Architecture
- **Location**: main/main.c:229
- **Detail**: Phase 3 contract: long Refresh hold must not crash and must not restart in a loop when WiFi was never inited. `forget_wifi_and_reprovision()` still erases NVS WiFi keys and `esp_restart()`. If the key is still held after reboot, `last_boot_state` starts at 0 and the 5 s hold fires again. Phase 3 is not fully complete (3.3 open); recorded so it is not lost before that manual sign-off.
- **Fix**: Under `CONFIG_RAMKA_OFFLINE`, log and return from the hold handler; do not restart.
- **Decision**: FIXED

### F7 — `CONFIG_RAMKA_LAN` is never read in C

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: main/Kconfig.projbuild:12
- **Detail**: Both flags default `n`. LAN paths use `#if !CONFIG_RAMKA_OFFLINE`, so “neither” is the full upstream network stack. Kconfig help says the config UI exists only when LAN is enabled. Harmless on E1004 because the board overlay sets `CONFIG_RAMKA_OFFLINE=y`. Other boards / leftover `sdkconfig` stay full-network.
- **Fix**: Drive LAN paths with `CONFIG_RAMKA_LAN`, or default `RAMKA_OFFLINE=y` in this fork’s Kconfig.
- **Decision**: FIXED

### F8 — Offline `/api/config` still serializes `access_token` / HTTP header fields

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: main/http_server.c:1350
- **Detail**: NVS load of URL/HA/AI/access-token keys is skipped offline, so getters are empty unless a setter runs. `config_manager_set_access_token` / `set_http_header_*` are not `#if !CONFIG_RAMKA_OFFLINE`. GET `/api/config` still emits `access_token`, `http_header_key`, `http_header_value`. Latent unless `http_server_init` runs (see F3).
- **Fix**: Mirror the HA/AI `#if` on those getters/setters and on the JSON fields.
- **Decision**: FIXED

## Verification

### Automated (reviewed phases)

- `make test-host`: not run here (no `make` / `cmake` on this Windows host). Marked `[x]` in Progress from f97d5bd / 640f1b8.
- `make format-check`: C/clang-format not run (no `clang-format`). Webapp Prettier: pass. process-cli Prettier: pass.
- `make test-process-cli`: `npm run test:coverage` failed on Node v25.8.0 (`yargs` / `c8` `require is not defined`). `npm test` passed: 8 suites, 199 tests.
- `make test-webapp`: vitest coverage passed: 34 files, 526 tests. Playwright e2e not run (full `make test-webapp` also runs `npm run test:e2e`).
- `cd webapp && npm run build` with offline: `npm run build:offline` passed (`index.js` 205.90 kB, gzip 77.33 kB). Grep of `main/webapp/` found no `openai_api_key` / `ha_url`.

### Manual (reviewed phases)

- 1.3 Menuconfig / E1004 defaults: `[x]` — evidence in `Kconfig.projbuild` + `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004` (`CONFIG_RAMKA_OFFLINE=y`).
- 2.3 Timer wake without WiFi: `[x]` — code evidence (`wifi_manager_init` inside `#if !CONFIG_RAMKA_OFFLINE` on the deep-sleep path). No serial log in the change folder.
- 4.3 Smaller gzip bundle: `[x]` — local offline build is a single `index.js` 205.90 kB; CMake embeds only the core four gz files when OFFLINE.

### Out of scope this review

- Phase 3 manual 3.3 still open (cold boot / buttons / SD on hardware). F6 (BOOT-hold loop) was fixed during triage.
- Phase 5 docs (`README.md`, `WYMAGANIA.md`, `docs/BOARDS.md`, `docs/DEV.md`, `process-cli/README.md`) are uncommitted and not reviewed.
- Uncommitted webapp edits vs 49bcc8a are formatting only.

## Triage

All 8 findings FIXED (2026-12-05):

- F1 Fix A — `build.py` default board E1004; CI `--board seeedstudio_reterminal_e1004 --step webapp`
- F2 — `esp_http_client` LAN-only; URL fetch in `utils.c` wrapped
- F3 Fix A — `http_server.c` moved to `SOURCES_NETWORK`; stubs in `ramka_offline_stubs.c`
- F4 — `isOfflineProductBuild()` (Vite mode **or** `VITE_RAMKA_OFFLINE=true`)
- F5 — SNTP callback/register skipped offline
- F6 — BOOT-hold logs once and latches; no restart
- F7 — `CONFIG_RAMKA_OFFLINE` default `y`
- F8 — access_token / HTTP header getters/setters no-op offline; JSON fields with URL/HA block
