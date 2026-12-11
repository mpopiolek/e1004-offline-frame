# e1004-offline-frame

A reduced [esp32-photoframe](https://github.com/aitjcize/esp32-photoframe) for **offline** use: photos are read from an SD card on a **Seeed reTerminal E1004** (13.3" panel, 1200×1600).

Polish guide: [README.pl.md](README.pl.md).

There is no prebuilt binary in this repository. Building needs ESP-IDF v6 or later.

## What it does

A local e-paper frame with no dependency on the internet:

- albums and rotation from the SD card (**.epdgz** files prepared on a PC)
- buttons, deep sleep, battery / USB
- no URL fetch, Home Assistant, AI, or network OTA in the default build (`CONFIG_RAMKA_OFFLINE=y`)
- an optional mode B (LAN: WiFi, web panel, upload) as a **separate** flash (`CONFIG_RAMKA_LAN`). It does not replace the default offline build

**Do not copy a raw JPG from a phone onto the card.** This fork does not decode large JPEGs from the SD card. Convert on a computer (`photoframe-process` / `process-cli`).

## Quick start (E1004)

### 1. Firmware

- Build: `./build.py --board seeedstudio_reterminal_e1004` (ESP-IDF v6+; details in [docs/DEV.md](docs/DEV.md)). On Windows: `python build.py --board seeedstudio_reterminal_e1004`.
- Flash over USB (`idf.py -p PORT flash`) or with a web flasher.

The default build for this board is the offline image and a slim web app. CI builds only that image.

#### Mode B (LAN), a separate image

This does not change the default build. `--fullclean` is required when switching product in an existing `build/` directory (an old `sdkconfig` does not pick up the new overlay by itself).

```bash
./build.py --board seeedstudio_reterminal_e1004 --product lan --fullclean
```

Windows: `python build.py --board seeedstudio_reterminal_e1004 --product lan --fullclean`.

Overlay: `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004.lan` (`CONFIG_RAMKA_OFFLINE=n`, `CONFIG_RAMKA_LAN=y`). Web app: `npm run build:lan`.

In this image the frame joins a 2.4 GHz home network, shows `.epdgz` files from the card, and serves a web panel: gallery, upload, albums, and local settings (orientation, schedule, deep sleep, HTTP password). After it connects, open `http://photoframe.local` (or `http://<name>.local` when line 3 of `wifi.txt` sets another name) or the IP printed on the serial log. Firmware updates stay on USB. WiFi details: [docs/WIFI_SETUP.md](docs/WIFI_SETUP.md). HTTP routes for this image: [docs/API.md](docs/API.md).

First boot with no saved network: a QR code and a captive portal (`http://192.168.4.1`), or a `wifi.txt` file. The firmware reads `/storage/config/wifi.txt` first, then `/storage/wifi.txt` (on a card in a PC: `config/wifi.txt`, or the file at the card root). Line 1 is the SSID, line 2 the password, line 3 an optional device name. The file stays on the card. While it is there, holding Refresh for 5 seconds clears the network stored on the frame and the next boot reads the same file again. The setup hotspot opens when the file is gone.

The panel is reachable after power-on and after Refresh, until the frame sleeps (about 2 minutes on battery; about 10 minutes during first-time WiFi setup). On USB the E1004 does not sleep, so the panel stays up. A timer wake and the Next button change the photo from the card and return to sleep, with no HTTP server. While WiFi is up the clock also syncs from NTP; the E1004 RTC still runs the schedule.

Flash the binary from the last build with `idf.py -p PORT flash`. Return to mode A with the command from step 1 plus `--fullclean`. Details: [docs/DEV.md](docs/DEV.md).

### 2. Photos on a PC

One file (the output folder is the album on the card):

```bash
photoframe-process photo.jpg -o sd-export/Default/ -d 1200x1600 --format epdgz
```

Several files, or a whole album:

```bash
photoframe-process ./photos/ -o sd-export/ -d 1200x1600 --format epdgz
```

A Polish double-click helper lives in `process-cli/templates/frame-sd-workspace`. See [process-cli/README.md](process-cli/README.md).

Set orientation and cropping on the PC (upstream does not smart-rotate portrait JPEGs on the card; see [REQUIREMENTS.md](REQUIREMENTS.md) §5.1). The `.epdgz` export is a finished 1200×1600 image.

`--upload` and `--direct` need the LAN image while the frame is awake. The offline image has no HTTP server.

### 3. SD card layout

On the frame's data partition (mounted at **`/storage`**):

```text
/storage/images/
  Default/          ← default album (enabled on first boot)
    photo1.epdgz
    photo2.epdgz
  Holiday/
    img001.epdgz
```

- Each **subfolder** of `images/` is an album.
- Rotation uses only **enabled** albums (the list is kept in NVS; `Default` is enabled on first boot).
- Extensions used in rotation: **`.epdgz`** (the MVP), and optionally `.bmp` / `.png` already at panel size, with no further processing. **`.jpg` is not scanned.**

Copy the `images/` tree onto the card (for example from `sd-export/` after conversion).

### 4. Buttons (reTerminal E1004)

| Button | Action |
|--------|--------|
| **Refresh** | Wake |
| **Next** (right) | Next photo in the rotation |
| **Prev** (left) | Clear the panel |

Holding Refresh for 5 seconds, once a LAN image is running, clears the saved WiFi network. The captive portal comes back only when `wifi.txt` is no longer on the card.

### 5. What you should see

- Offline image, after inserting the card and powering on: a photo from an enabled album, with no WiFi (the log has no "Initializing WiFi" on a timer wake or a cold boot).
- LAN image, after a network is saved: the log prints `http://<ip>` and `http://<name>.local`. A timer wake and the Next button change the photo and the frame sleeps. The web panel is up after power-on, after Refresh, or the whole time on USB.
- The cron schedule runs when the clock is set (RTC on the E1004; the LAN image also uses NTP while WiFi is up). Otherwise use the buttons.

## Source

Based on MIT firmware: [aitjcize/esp32-photoframe](https://github.com/aitjcize/esp32-photoframe).

## Documentation

- [REQUIREMENTS.md](REQUIREMENTS.md) - scope and product decisions
- [docs/DEV.md](docs/DEV.md) - build, `CONFIG_RAMKA_OFFLINE` / `CONFIG_RAMKA_LAN`
- [docs/WIFI_SETUP.md](docs/WIFI_SETUP.md) - first network on the LAN image
- [docs/API.md](docs/API.md) - REST; the LAN image exposes local routes only
- [docs/BOARDS.md](docs/BOARDS.md) - hardware notes, including the shared SPI bus for the panel and the SD card on the E1004
