# Requirements: slimming down esp32-photoframe

This document describes the scope of a reduced [aitjcize/esp32-photoframe](https://github.com/aitjcize/esp32-photoframe) firmware for **offline** use: photos are read only from the SD card (or from local flash on a board that has no SD card).

Source: MIT License (Copyright 2025 Wei-Ning Huang / AZ). Modification and forking are allowed when the copyright notice and the MIT text are kept.

---

## 1. Product goal

A local e-paper frame that:

- works without the internet,
- shows photos from the SD card / flash,
- keeps the image quality of the original firmware (palette, dithering),
- can optionally stay on the local network (a web panel) with no dependency on external services.

---

## 2. Target modes

| Mode | Description | Priority |
|------|-------------|----------|
| A. Offline, no WiFi | No network. Source: SD card. Control: buttons. | Target / minimal |
| B. Offline with LAN | WiFi on the home network only. Web panel and local upload. No URL / HA / AI / network OTA. | Optional extension |

Default rotation configuration: `rotation_mode = storage`.

---

## 3. Features to KEEP

### 3.1 Image and quality

- **MVP (E1004 fork):** photos on the SD card as **`.epdgz`** from `process-cli` on a PC (panel resolution 1200×1600). Cropping, dithering, and the palette are done on the computer.
- Optionally on the device: finished **BMP / PNG / EPDGZ** already at panel size (no further processing). Decoding a JPEG/PNG "from a phone" is not an MVP acceptance path for this fork.
- Measured color palette and calibration (mainly LAN mode / upstream).
- Dithering (Floyd-Steinberg and the other algorithms already in the firmware).
- Correction: exposure, saturation, contrast, shadows / highlights.
- Panel orientation: landscape / portrait, rotation 0 / 90 / 180 / 270.
- Display of finished BMP / EPDGZ (no further processing when the file is already panel-sized).

### 3.2 Storage and local rotation

- Albums on the SD card (or LittleFS on boards without an SD card).
- Enabling / disabling albums in the rotation.
- Random or sequential rotation.
- A cron schedule (when the clock is set: RTC, or time synced earlier).
- A "next photo" button, independent of the schedule.

### 3.3 Power and hardware

- Deep sleep (the default), for a long time on battery.
- Always-on mode (deep sleep turned off).
- Battery / charging / USB status (where the hardware supports it).
- Buttons: wake, rotate, clear (depending on the board).
- Temperature / humidity sensors and an RTC, when the board has them.

### 3.4 Local control (mode B)

- A web panel on the LAN (`photoframe.local` / IP) after power-on and after the Refresh button, and for as long as the frame stays awake on USB (the E1004 does not sleep on external power) or when deep sleep is turned off.
- A timer wake and the Next button: change the photo from the card and return to sleep, with no HTTP server.
- Gallery, drag-and-drop upload, albums.
- Settings for orientation, palette, local rotation, and deep sleep.
- An optional HTTP Basic password.
- A REST API limited to local operations (display, albums, config with no fields for networked services).
- SNTP sync once a day while WiFi is up. A missing time-server reply does not stop rotation from the card (the E1004 has an RTC).

### 3.5 Install and upkeep

- Flash over USB (web flasher / esptool).
- WiFi setup in mode B only: a captive portal (QR on the panel, then `http://192.168.4.1`) or `wifi.txt`. The firmware reads `/storage/config/wifi.txt` first, then `/storage/wifi.txt` (line 1: SSID, line 2: password, line 3: optional device name). The file stays on the card; while it is there, clearing the network from NVS loads it again.
- Factory reset / erase settings over USB.

---

## 4. Features to CUT

### 4.1 Network photo sources

- Rotation from a URL (`rotation_mode = url`).
- Fetching images over HTTP(S) (weather, news, any image server).
- Companion server: Google Photos, Immich, Synology Photos, Unsplash, Pexels, Telegram, URL proxy, collages, date / weather overlays.
- Saving fetched images into the Downloads album.

### 4.2 External integrations

- Home Assistant (`ha-esp32-photoframe`, `ha_url`).
- HA Puppet as an image source.
- The companion app as a required piece. Offline/SD operation does not need it.

### 4.3 AI

- OpenAI / Gemini image generation in the web UI.
- Storing and using the `openai_api_key` / `google_api_key` keys.

### 4.4 The network as a service

- OTA over the network (updates stay USB-only).
- NTP as a hard dependency of the frame. Mode A does not sync the clock from the network (the E1004 has an RTC, so cron runs; without an RTC the schedule may sit still, and the buttons still work). Mode B, while WiFi is up, does a daily SNTP sync and keeps showing the card when that sync fails.
- Certificate pinning / a Bearer token / custom headers for URL fetches.
- Backoff after failed URL fetches.

### 4.5 UI / API tied to the above

- Settings sections: Auto Rotate URL, AI Generation, HA.
- API endpoints: URL fetch, network OTA check/update, sensor/HA push when they exist only for online integrations.
- Build dependencies that exist only for those paths (remove them, or turn them off with conditional compilation).

---

## 5. Photo scaling behavior (UX requirement)

With the frame set level and a portrait photo:

### 5.1 Scaling and orientation (E1004 fork decision)

**Upstream**, for a JPEG/PNG on the card: detect a portrait image (`height > width`), rotate 90° clockwise, scale with **cover**, no letterbox. **EXIF Orientation is ignored.**

**This fork (offline MVP):** does not rely on that path for photos from a phone. The user prepares **`.epdgz`** on a PC (`photoframe-process`, `-d 1200x1600`, and `--auto-orient` when needed). That is strategy **R2** done outside the firmware (cover / crop in the CLI, with no "turn it on its side" step in the frame).

Raw JPG files on the SD card are neither required nor supported in the MVP acceptance criteria (see §9.1).

### 5.2 Other strategies (outside the MVP)

| Option | Description | Status in this fork |
|--------|-------------|---------------------|
| R1 | Upstream: 90° rotation + cover on the SD card | Not MVP |
| R2 | Cover with no rotation of the content, preprocessed on a PC | **Accepted** (`.epdgz`) |
| R3 | Fit with bars | Not MVP |
| R4 | A cover/fit choice in the UI | Not MVP |

---

## 6. Hardware in scope

**First target board of this fork:** Seeed **reTerminal E1004** (13.3", 1200×1600, SPI SD and the panel on one bus). The MVP build, CI, and documentation refer to `seeedstudio_reterminal_e1004`.

Other upstream boards stay in the source tree and are not the target of this reduction:

| Board | SD | Notes |
|-------|----|-------|
| Seeed reTerminal **E1004** | Yes (SPI) + flash | **Fork MVP**. RTC, SHT40 |
| Waveshare PhotoPainter 7.3" | Yes (SDIO) | Outside the fork MVP |
| Seeed reTerminal E1002 / E1003 | Yes (SPI) + flash | Outside the fork MVP |
| M5Stack M5Paper v1.0/v1.1 | Yes (SPI) | ESP32, a separate binary |
| Seeed XIAO EE02 / EE03 / EE04 | Flash (+ SD on some) | Outside the fork MVP |

---

## 7. Non-functional requirements

- Derivative license: MIT, keeping the copyright notices (the project, plus Waveshare GUI / XPowersLib).
- Build: ESP-IDF as upstream; `build.py` for the selected board.
- Conditional compilation (`CONFIG_...`) instead of hard deletion, when that makes syncing with upstream easier.
- User documentation for flashing, the SD album layout, rotation, and the buttons: English in `README.md`, Polish in `README.pl.md`.
- No dependency on cloud accounts or API keys for basic operation.

---

## 8. Out of scope (for now)

- A new mobile UI.
- Our own photo server.
- Home Assistant integration.
- AI generation.
- M5Paper touchscreen support.
- A full rewrite away from the esp32-photoframe base.

---

## 9. Acceptance criteria (MVP)

### 9.1 Files on the SD card

- **Required:** albums of **`.epdgz`** files (1200×1600), prepared on a PC.
- **Optional:** `.bmp` / `.png` already at panel size (no scaling in the firmware).
- **Outside the MVP:** raw `.jpg` from a phone on the SD card (absent from rotation; the user converts it with `photoframe-process`).

### 9.2 Frame behavior

1. After flashing and inserting a card with an `.epdgz` album, the frame shows photos **with no WiFi** (offline mode).
2. The rotate button (E1004: **Next**) shows the next photo; clear (**Prev**) clears the panel.
3. Deep sleep, and wake by a button or by the rotation timer (when the time is known; RTC on the E1004).
4. The default build (`CONFIG_RAMKA_OFFLINE`) has no active URL / HA / AI / network-OTA paths.
5. Image quality matches upstream through PC preprocess (dithering and the palette in the CLI). The chip does not decode JPEG.
6. The README describes the SD layout (`/storage/images/...`), the PC pipeline, and the E1004 buttons.

---

## 10. Open decisions

Settled in this fork (2026-12):

- [x] Mode **A** (offline, `CONFIG_RAMKA_OFFLINE=y`) stays the default E1004 build and the CI job. Mode **B** is a separate image: `./build.py --board seeedstudio_reterminal_e1004 --product lan` (overlay `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004.lan`: `CONFIG_RAMKA_OFFLINE=n`, `CONFIG_RAMKA_LAN=y`). Switching the profile in an existing `build/` requires `--fullclean`.
- [x] Scaling: **R2 via PC preprocess** (`.epdgz`). Raw JPEG on the SD card is outside the MVP.
- [x] EXIF on the SD card: outside the MVP; orientation is handled in `photoframe-process` (`--auto-orient` and related flags).
- [x] **process-cli stays**; preparing EPDGZ on a PC is required in the MVP.
- [x] First board: **reTerminal E1004**.
- [x] The cut is **`CONFIG_RAMKA_OFFLINE` / `CONFIG_RAMKA_LAN`** plus a slim webapp (`VITE_RAMKA_OFFLINE`).

Still open, outside the MVP:

- [x] Full mode B (LAN upload, full web panel) on the E1004: hardware acceptance (flash, WiFi, panel, upload, rotation, no calls to cloud APIs).
- [ ] A CI matrix of every board in `boards.json`.

---

## 11. Glossary

| Term | Meaning |
|------|---------|
| cover | scale to fill the screen and crop the overflow |
| fit | the whole photo in the frame, with possible background bars |
| deep sleep | ESP32 deep sleep (~µA), wake by GPIO / timer |
| rotation_mode storage | rotation from local storage |
| EPDGZ | the packed e-paper panel format used by this project |
