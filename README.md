# ramka

Okrojona wersja [esp32-photoframe](https://github.com/aitjcize/esp32-photoframe) pod pracę **offline** - odczyt zdjęć z karty SD na **Seeed reTerminal E1004** (panel 13,3", 1200×1600).

## Cel

Lokalna ramka e-paper bez zależności od internetu:

- albumy i rotacja z karty SD (pliki **`.epdgz`** przygotowane na PC)
- przyciski, deep sleep, bateria / USB
- bez URL, Home Assistant, AI i OTA przez sieć w domyślnym buildzie (`CONFIG_RAMKA_OFFLINE=y`)
- opcjonalny tryb B (LAN: WiFi, panel WWW, upload) jako **osobny** flash (`CONFIG_RAMKA_LAN`); nie zastępuje domyślnego buildu offline

**Surowe JPG z telefonu nie wrzucasz na kartę** - firmware w tym forku nie dekoduje dużych JPEG z SD w MVP. Konwersja odbywa się na komputerze (`photoframe-process` / `process-cli`).

## Szybki start (E1004)

### 1. Firmware

- Zbuduj: `./build.py --board seeedstudio_reterminal_e1004` (wymaga ESP-IDF v6+; szczegóły w [docs/DEV.md](docs/DEV.md)).
- Wgraj po USB (`idf.py -p PORT flash`) lub web flasherem.

Domyślny build tej płytki ustawia tryb offline i odchudzoną webappę. CI buduje tylko ten obraz.

#### Tryb B (LAN) - osobny obraz

Nie zmienia domyślnego buildu. `--fullclean` jest potrzebny przy przełączaniu profilu w istniejącym katalogu `build/` (stary `sdkconfig` nie wczytuje nowego overlay sam).

```bash
./build.py --board seeedstudio_reterminal_e1004 --product lan --fullclean
```

Windows: `python build.py --board seeedstudio_reterminal_e1004 --product lan --fullclean`.

Overlay: `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004.lan` (`CONFIG_RAMKA_OFFLINE=n`, `CONFIG_RAMKA_LAN=y`). Webapp: `npm run build:lan`.

W tym obrazie: provisioning WiFi (kod QR i captive portal albo `wifi.txt` w katalogu głównym magazynu), panel WWW, galeria i upload, rotacja `.epdgz` z karty SD. Bez URL, Home Assistant, AI i OTA przez sieć.

Wgranie binarki z ostatniego buildu: `idf.py -p PORT flash`. Powrót do trybu A: komenda z punktu 1 plus `--fullclean`. Szczegóły: [docs/DEV.md](docs/DEV.md).

### 2. Zdjęcia na PC

Jedna komenda (folder wyjściowy = album na karcie):

```bash
photoframe-process zdjecie.jpg -o sd-export/Default/ -d 1200x1600 --format epdgz
```

Więcej plików / cały album:

```bash
photoframe-process ./zdjecia/ -o sd-export/ -d 1200x1600 --format epdgz
```

Skrót polski (szablon `process-cli/templates/ramka-sd-workspace`): [process-cli/README.md](process-cli/README.md).

Orientacja i kadrowanie ustaw na PC (upstream na SD nie robi „inteligentnego” obrotu pionowych JPEG - patrz [WYMAGANIA.md](WYMAGANIA.md) §5.1). W eksporcie `.epdgz` panel dostaje gotowy obraz 1200×1600.

### 3. Układ karty SD

Na partycji danych ramki (mount **`/storage`**):

```text
/storage/images/
  Default/          ← domyślny album (włączony przy pierwszym bootcie)
    foto1.epdgz
    foto2.epdgz
  Wakacje/
    img001.epdgz
```

- Każdy **podfolder** w `images/` to osobny album.
- W rotacji biorą udział tylko **włączone** albumy (lista trzymana w NVS; przy pierwszym uruchomieniu włączony jest `Default`).
- Obsługiwane rozszerzenia w rotacji: **`.epdgz`** (MVP), ewentualnie `.bmp` / `.png` w rozmiarze panelu - bez ponownej obróbki. **`.jpg` nie jest skanowany.**

Skopiuj drzewo `images/` na kartę (np. z `sd-export/` po konwersji).

### 4. Przyciski (reTerminal E1004)

| Przycisk | Funkcja |
|----------|---------|
| **Refresh** | Budzenie / odświeżenie (wake) |
| **Next** (prawy) | Następne zdjęcie w rotacji |
| **Prev** (lewy) | Wyczyszczenie panelu (clear) |

Długie przytrzymanie Refresh przy bootcie - jak upstream (m.in. forget WiFi w buildzie LAN).

### 5. Co powinieneś zobaczyć

- Po włożeniu karty i włączeniu: zdjęcie z włączonego albumu **bez łączenia WiFi** (log bez „Initializing WiFi” przy timer wake / cold boot w trybie offline).
- Harmonogram cron działa, gdy zegar jest ustawiony (RTC na E1004); inaczej sterujesz przyciskami.

## Źródło

Bazuje na firmware MIT: [aitjcize/esp32-photoframe](https://github.com/aitjcize/esp32-photoframe).

## Dokumentacja

- [WYMAGANIA.md](WYMAGANIA.md) - zakres i decyzje produktowe
- [docs/DEV.md](docs/DEV.md) - build, `CONFIG_RAMKA_OFFLINE` / `CONFIG_RAMKA_LAN`
- [docs/BOARDS.md](docs/BOARDS.md) - uwagi sprzętowe (m.in. współdzielona magistrala SPI panel + SD na E1004)

## 10xDevs

W tym katalogu używamy skili kursu 10x (`10x get`, profil Cursor, język PL).