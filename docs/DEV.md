# Developer Guide

This guide covers building the firmware from source and advanced configuration options.

## Software Requirements

- ESP-IDF v6.0 or later
- Python 3.7+ (for build tools)
- npm, vite (note: this excludes use under Wayland)
- ESP Component Manager (comes with ESP-IDF)

## Building from Source

### 1. Set up ESP-IDF

```bash
# Source the ESP-IDF environment
cd <path to esp-idf>
. ./export.sh
```

### 2. Build the Project

We provide a `build.py` helper script that handles configuration and building for different boards.

**This fork (ramka):** the supported product target is **Seeed reTerminal E1004** (`seeedstudio_reterminal_e1004`, 1200×1600, default `CONFIG_RAMKA_OFFLINE=y`). Other board IDs in the script match upstream sources but are not built in CI here.

```bash
cd <path to photoframe-api>

# install npm dependencies
cd webapp
npm install
cd ..

# Build for Waveshare PhotoPainter (7.3" 6-color e-paper)
./build.py --board waveshare_photopainter_73

# Build for Seeed Studio XIAO EE02 (13.3" 6-color e-paper)
./build.py --board seeedstudio_xiao_ee02

# Build for Seeed Studio XIAO EE03 (10.3" 16-level grayscale e-paper)
./build.py --board seeedstudio_xiao_ee03

# Build for Seeed Studio XIAO EE04 (7.3" 6-color or 7.5" grayscale e-paper)
./build.py --board seeedstudio_xiao_ee04

# Build for Seeed Studio reTerminal E1001 (7.5" 4-level grayscale e-paper)
./build.py --board seeedstudio_reterminal_e1001

# Build for Seeed Studio reTerminal E1002 (7.3" 6-color e-paper)
./build.py --board seeedstudio_reterminal_e1002

# Build for Seeed Studio reTerminal E1003 (10.3" 16-level grayscale e-paper)
./build.py --board seeedstudio_reterminal_e1003

# Build for Seeed Studio reTerminal E1004 (13.3" 6-color e-paper)
# Default product on this board: offline (tryb A). CI builds this image only.
./build.py --board seeedstudio_reterminal_e1004

# Mode B (LAN) for E1004 only — a second image, not a replacement for the
# command above. --fullclean is required when switching product in an existing
# build tree: an old sdkconfig is not regenerated from the new defaults.
./build.py --board seeedstudio_reterminal_e1004 --product lan --fullclean

# M5Stack M5Paper v1.0/v1.1 (4.7" 16-level grayscale, ESP32 — not S3)
./build.py --board m5stack_m5paper_v11

# Clean build (optional)
./build.py --board waveshare_photopainter_73 --fullclean
```

The script automatically:
1. Builds the frontend webapp (`webapp/`)
2. Sets the correct `sdkconfig.defaults` for the selected board
3. Passes the board's target chip via `-DIDF_TARGET` (`esp32s3` for every board
   except the M5Paper, which is a plain `esp32`)
4. Runs `idf.py build` OR `idf.py build` with correct options

### 3. Flash and Monitor

The project uses ESP Component Manager to automatically download the `esp_jpeg` component during the first build.

```bash
# Flash to device (replace PORT with your serial port, e.g., /dev/cu.usbserial-*)
idf.py -p PORT flash

# Monitor output
idf.py -p PORT monitor

# Flash and monitor in one go
idf.py -p PORT flash monitor
```

**Note:** On the first build, ESP-IDF will automatically download the `esp_jpeg` component from the component registry. This requires an internet connection.

### Flashing a release binary by hand

The [web flasher](https://aitjcize.github.io/esp32-photoframe/#flash) is the
easy way, and keeps the frame's settings. To flash from the command line
instead, download the merged binary for your board from
[Releases](https://github.com/aitjcize/esp32-photoframe/releases). Writing it at
0x0 resets every setting, WiFi included (stored photos are kept):

```bash
# ESP32-S3 boards (everything except the M5Paper)
esptool.py --chip esp32s3 --port /dev/ttyUSB0 --baud 921600 write_flash 0x0 photoframe-firmware-<board>-merged.bin

# M5Stack M5Paper (ESP32)
esptool.py --chip esp32 --port /dev/ttyUSB0 --baud 921600 write_flash 0x0 photoframe-firmware-m5stack_m5paper_v11-merged.bin
```

If the board isn't detected, put it in download mode first (on the
PhotoPainter: hold BOOT and press PWR).

## Configuration Options

### Ramka product modes (offline vs LAN)

Firmware Kconfig symbols in **Component config → Ramka product mode** (`main/Kconfig.projbuild`):

| Symbol | Purpose |
|--------|---------|
| `CONFIG_RAMKA_OFFLINE` | SD-only frame: no URL fetch, Home Assistant, or HTTPS OTA. The default E1004 build sets this via `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004`. Offline builds omit `ota_manager.c`, `ha_integration.c`, and `cert_pin.c`, and do not link `esp_https_ota`. |
| `CONFIG_RAMKA_LAN` | Mode B on E1004: WiFi provisioning, HTTP UI, gallery upload, SD rotation of `.epdgz`. No URL fetch, Home Assistant, AI, or HTTPS OTA. Requires `CONFIG_RAMKA_OFFLINE` off. Not the default and not built in CI. |

Webapp build flags (Vite `import.meta.env`):

| Env var | When set |
|---------|----------|
| `VITE_RAMKA_OFFLINE=true` | `npm run build:offline` or `build.py --board seeedstudio_reterminal_e1004` (webapp step). Omits URL/HA/AI/OTA settings UI and shrinks the embedded gzip bundle (~77 kB `index.js.gz` vs ~206 kB full). |
| `VITE_RAMKA_LAN=true` | `npm run build:lan` (`.env.lan`), run by `build.py --product lan`. Local panels and gallery stay; URL/HA/AI/OTA UI stays hidden. |

The LAN bundle is smaller because `index.js` omits the landing page and OTA UI, while the gzip file list stays the same as the upstream dev UI (`WEBAPP_EMBED_GALLERY` on top of `WEBAPP_EMBED_CORE`).

**Mode B (LAN) build and flash (E1004 only).** `./build.py --product lan` builds the LAN webapp and appends `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004.lan` after the board defaults. That overlay sets `CONFIG_RAMKA_OFFLINE=n` and `CONFIG_RAMKA_LAN=y`. A normal E1004 build does not load it.

```bash
./build.py --board seeedstudio_reterminal_e1004 --product lan --fullclean
idf.py -p PORT flash
```

On Windows PowerShell use `python build.py` instead of `./build.py`. Flash writes the image from the last build. Return to the default offline product with `./build.py --board seeedstudio_reterminal_e1004 --fullclean`.

WiFi setup in this image is the captive portal (QR on the panel, then `http://192.168.4.1`; see [WIFI_SETUP.md](WIFI_SETUP.md)) or `wifi.txt`. The firmware tries `/storage/config/wifi.txt` first, then `/storage/wifi.txt` (on a card in a PC: `config/wifi.txt`, or the file at the card root). Line 1 is the SSID, line 2 the password, line 3 an optional device name. The file stays on the card. While it is there, holding Refresh for 5 seconds clears the saved network and the next boot reads the file again; the setup hotspot opens when the file is gone.

After the frame has an address, the log prints `http://<ip>` and `http://<name>.local` (default `http://photoframe.local`). That server starts on power-on and on the Refresh wake, and it stays up while the E1004 is on USB or deep sleep is turned off. A battery frame sleeps after about 2 minutes (about 10 minutes during first-time WiFi setup). A timer wake, and a Next press that wakes the frame from deep sleep, change the `.epdgz` on the panel and go back to sleep; they do not start WiFi or HTTP. While the frame is already awake, Next still rotates and the server stays up. SNTP runs once a day while WiFi is up. The E1004 RTC still drives the cron schedule if that sync does not complete. Photos still come from SD; the panel can also upload into albums. The frame does not call URL, Home Assistant, AI, or network OTA endpoints. Those routes are absent from [API.md](API.md) on this image.

**CI (this fork):** GitHub Actions builds firmware only for `seeedstudio_reterminal_e1004`
(`scripts/ci_boards.py` → `CI_BOARD_IDS`). Upstream built every board in `boards.json`.

Edit `main/config.h` to customize firmware behavior:

```c
#define AUTO_SLEEP_TIMEOUT_SEC      120          // Auto-sleep timeout (2 minutes)
#define DEFAULT_ROTATE_CRON         "0 */12 *"       // Default rotation schedule (every 12h)
#define DISPLAY_WIDTH               800           // E-paper width
#define DISPLAY_HEIGHT              480    // E-paper height
```

### Key Configuration Parameters

- **AUTO_SLEEP_TIMEOUT_SEC**: Time in seconds before the device enters deep sleep when idle
- **DEFAULT_ROTATE_CRON**: Default rotation schedule (cron) for fresh devices, configurable via the web interface
- **DISPLAY_WIDTH/HEIGHT**: E-paper display dimensions (800×480 for landscape)

## Development Workflow

### Serial Monitor

Monitor device logs in real-time:

```bash
idf.py -p PORT monitor
```

Press `Ctrl+]` to exit the monitor.

### Erase Flash

To completely reset the device (including WiFi credentials):

```bash
idf.py erase-flash
```

### Finding Serial Port

**macOS:**
```bash
ls /dev/cu.*
```

**Linux:**
```bash
ls /dev/ttyUSB*
```

**Windows:**
Check Device Manager for COM ports.

## Project Structure

```
esp32-photoframe/
├── main/
│   ├── main.c                 # Entry point
│   ├── config.h               # Configuration
│   ├── display_manager.c      # E-paper display control
│   ├── http_server.c          # Web server and API
│   ├── image_processor.c      # Image processing (dithering, tone mapping)
│   ├── power_manager.c        # Sleep/wake management
│   └── webapp/                # Web interface files
├── components/
│   └── epaper_src/            # E-paper driver
├── process-cli/               # Node.js CLI tool
└── docs/                      # Demo page
```

## Debugging

### Enable Verbose Logging

In `idf.py menuconfig`:
1. Navigate to `Component config` → `Log output`
2. Set default log level to `Debug` or `Verbose`

### Checking the low battery badge on a frame on USB

The badge is never drawn on USB power, so to look at it on the desk build
with a forced charge level:

```bash
EXTRA_CPPFLAGS=-DLOW_BATTERY_BADGE_DEMO_PERCENT=12 python3 build.py --board <board> --fullclean
```

Every picture then carries the badge. Rebuild without the flag
before flashing a frame for real use.

### Decoding a crash report

When the firmware panics it saves a core dump to the `coredump` partition. The
next boot turns it into a one-line record, logs it (`COREDUMP: ...`, also in the
debug log when that is on) and keeps it until cleared: the web UI shows it
under **Settings → Maintenance → Last Crash** (Copy Report copies the line),
and `GET /api/system-info` returns it as `last_crash`. For example:

```
LoadProhibited, vaddr 0x00000000 | task httpd, pc 0x4201a2b3, bt 0x4201a2b3 0x4201c3d4 0x4037a1b2 | fw v2.20.1, elf 1a2b3c4d, board seeedstudio_xiao_ee02 | found 2026-09-21T14:13:20Z | dump 23456 B
```

To turn the addresses into source lines:

1. Download `<board>-<version>.elf` for the reported `board` and `fw` from the
   [release](https://github.com/aitjcize/esp32-photoframe/releases) (for a
   local build, use `build/esp32-photoframe.elf` of that build).
2. Check that it is the build that crashed: its SHA-256 must start with the
   `elf` value. `fw unknown` means the frame was running a different build when
   it found the dump (e.g. it was reflashed after crash-looping); find the
   release ELF whose SHA-256 matches.
   ```bash
   shasum -a 256 seeedstudio_xiao_ee02-v2.20.1.elf
   ```
3. Resolve the PC and backtrace with the ESP-IDF toolchain (after
   `. $IDF_PATH/export.sh`). Use `xtensa-esp32-elf-addr2line` for the M5Paper,
   which is a plain ESP32:
   ```bash
   xtensa-esp32s3-elf-addr2line -pfiaC -e seeedstudio_xiao_ee02-v2.20.1.elf 0x4201a2b3 0x4201c3d4 0x4037a1b2
   ```

The dump is erased once its record is saved, so it can't be pulled over USB
afterwards; a dump the firmware can't summarise stays in flash for
`idf.py coredump-info`.

### Common Issues

**Build fails with component errors:**
- Ensure ESP Component Manager is up to date
- Delete `managed_components/` and rebuild

**Flash fails:**
- Check USB cable connection
- Try a different USB port
- Reduce baud rate: `idf.py -p PORT -b 115200 flash`

**Device not responding:**
- Press and hold BOOT button while connecting USB
- Try erasing flash: `idf.py erase-flash`
