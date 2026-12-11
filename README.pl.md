# e1004-offline-frame

Okrojona wersja [esp32-photoframe](https://github.com/aitjcize/esp32-photoframe) pod pracę **offline** - odczyt zdjęć z karty SD na **Seeed reTerminal E1004** (panel 13,3", 1200×1600).

Wersja angielska: [README.md](README.md).

W repozytorium nie ma gotowej binarki. Build wymaga ESP-IDF v6 lub nowszego.

## Cel

Lokalna ramka e-paper bez zależności od internetu:

- albumy i rotacja z karty SD (pliki **`.epdgz`** przygotowane na PC)
- przyciski, deep sleep, bateria / USB
- bez URL, Home Assistant, AI i OTA przez sieć w domyślnym buildzie (`CONFIG_RAMKA_OFFLINE=y`)
- opcjonalny tryb B (LAN: WiFi, panel WWW, upload) jako **osobny** flash (`CONFIG_RAMKA_LAN`); nie zastępuje domyślnego buildu offline

**Surowe JPG z telefonu nie wrzucasz na kartę** - firmware w tym forku nie dekoduje dużych JPEG z SD w MVP. Konwersja odbywa się na komputerze (`photoframe-process` / `process-cli`).

## Szybki start (E1004)

### 1. Firmware

- Zbuduj: `./build.py --board seeedstudio_reterminal_e1004` (wymaga ESP-IDF v6+; szczegóły w [docs/DEV.md](docs/DEV.md)). Windows: `python build.py --board seeedstudio_reterminal_e1004`.
- Wgraj po USB (`idf.py -p PORT flash`) lub web flasherem.

Domyślny build tej płytki ustawia tryb offline i odchudzoną webappę. CI buduje tylko ten obraz.

#### Tryb B (LAN) - osobny obraz

Nie zmienia domyślnego buildu. `--fullclean` jest potrzebny przy przełączaniu profilu w istniejącym katalogu `build/` (stary `sdkconfig` nie wczytuje nowego overlay sam).

```bash
./build.py --board seeedstudio_reterminal_e1004 --product lan --fullclean
```

Windows: `python build.py --board seeedstudio_reterminal_e1004 --product lan --fullclean`.

Overlay: `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004.lan` (`CONFIG_RAMKA_OFFLINE=n`, `CONFIG_RAMKA_LAN=y`). Webapp: `npm run build:lan`.

W tym obrazie ramka łączy się z domowym WiFi 2,4 GHz, pokazuje zdjęcia `.epdgz` z karty i udostępnia panel WWW: galeria, upload, albumy oraz ustawienia lokalne (orientacja, harmonogram, deep sleep, hasło HTTP). Adres po połączeniu: `http://photoframe.local` (albo `http://<nazwa>.local`, gdy trzecia linia `wifi.txt` nada inną nazwę) i adres IP z logu szeregowego. Aktualizacja firmware zostaje po USB. Szczegóły WiFi: [docs/WIFI_SETUP.md](docs/WIFI_SETUP.md). Trasy HTTP tego obrazu: [docs/API.md](docs/API.md).

Pierwsze uruchomienie bez zapisanej sieci: kod QR na panelu i captive portal (`http://192.168.4.1`), albo plik `wifi.txt`. Firmware szuka najpierw `/storage/config/wifi.txt`, potem `/storage/wifi.txt` (na karcie włożonej do komputera: `config/wifi.txt` albo plik w katalogu głównym). Linia 1 to SSID, linia 2 hasło, linia 3 opcjonalna nazwa urządzenia. Plik zostaje na karcie. Jeśli tam leży, przytrzymanie Refresh przez 5 s skasuje sieć z pamięci ramki i przy następnym starcie wczyta ten sam plik. Portal konfiguracyjny otwiera się wtedy, gdy pliku już nie ma.

Panel jest dostępny po włączeniu zasilania i po przycisku Refresh, dopóki ramka nie zaśnie (na baterii około 2 min; podczas pierwszej konfiguracji WiFi około 10 min). Na USB E1004 nie zasypia, więc panel zostaje. Budzenie timerem oraz przyciskiem Next zmienia zdjęcie z karty i wraca do snu, bez serwera HTTP. Przy włączonym WiFi zegar dodatkowo synchronizuje się z NTP; na E1004 harmonogram i tak ma RTC.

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

Orientacja i kadrowanie ustaw na PC (upstream na SD nie robi „inteligentnego” obrotu pionowych JPEG - patrz [REQUIREMENTS.md](REQUIREMENTS.md) §5.1). W eksporcie `.epdgz` panel dostaje gotowy obraz 1200×1600.

`--upload` i `--direct` działają na obrazie LAN, gdy ramka nie śpi. Obraz offline nie ma serwera HTTP.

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

Długie przytrzymanie Refresh (5 s), gdy obraz LAN już działa, kasuje zapisaną sieć WiFi. Captive portal wraca tylko wtedy, gdy na karcie nie zostało `wifi.txt`.

### 5. Co powinieneś zobaczyć

- Obraz offline, po włożeniu karty i włączeniu: zdjęcie z włączonego albumu bez łączenia WiFi (w logu nie ma „Initializing WiFi” przy wybudzeniu timerem ani przy zimnym starcie).
- Obraz LAN, po zapisanej sieci: w logu jest `http://<ip>` oraz `http://<nazwa>.local`. Wybudzenie timerem i przyciskiem Next zmienia zdjęcie i zasypia ramkę; panel WWW jest po włączeniu zasilania, po Refresh albo cały czas na USB.
- Harmonogram cron działa, gdy zegar jest ustawiony (RTC na E1004; w obrazie LAN dodatkowo NTP, gdy WiFi stoi). Inaczej sterujesz przyciskami.

## Źródło

Bazuje na firmware MIT: [aitjcize/esp32-photoframe](https://github.com/aitjcize/esp32-photoframe).

## Dokumentacja

- [REQUIREMENTS.md](REQUIREMENTS.md) - zakres i decyzje produktowe
- [docs/DEV.md](docs/DEV.md) - build, `CONFIG_RAMKA_OFFLINE` / `CONFIG_RAMKA_LAN`
- [docs/WIFI_SETUP.md](docs/WIFI_SETUP.md) - pierwsza sieć w obrazie LAN
- [docs/API.md](docs/API.md) - REST; w obrazie LAN tylko trasy lokalne
- [docs/BOARDS.md](docs/BOARDS.md) - uwagi sprzętowe (m.in. współdzielona magistrala SPI panel + SD na E1004)
