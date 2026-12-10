# Wymagania: redukcja funkcji esp32-photoframe

Dokument opisuje zakres okrojonej wersji firmware [aitjcize/esp32-photoframe](https://github.com/aitjcize/esp32-photoframe) pod pracę **offline** - odczyt zdjęć wyłącznie z karty SD (lub lokalnej pamięci flash, gdy płytka nie ma SD).

Źródło: MIT License (Copyright 2025 Wei-Ning Huang / AZ). Modyfikacja i fork są dozwolone przy zachowaniu noty copyright i tekstu MIT.

---

## 1. Cel produktu

Lokalna ramka e-paper, która:

- działa bez internetu,
- pokazuje zdjęcia z karty SD / flash,
- zachowuje jakość obrazu oryginalnego firmware (paleta, dithering),
- opcjonalnie może zostać w sieci lokalnej (panel WWW), ale bez zależności od usług zewnętrznych.

---

## 2. Tryb docelowy

| Tryb | Opis | Priorytet |
|------|------|-----------|
| A. Offline bez WiFi | Brak sieci. Źródło: karta SD. Sterowanie: przyciski. | Docelowy / minimalny |
| B. Offline z LAN | WiFi tylko w sieci domowej. Panel WWW i upload lokalny. Brak URL / HA / AI / OTA sieciowego. | Opcjonalny rozszerzony |

Domyślna konfiguracja rotacji: `rotation_mode = storage` (nie `url`).

---

## 3. Funkcje do ZOSTAWIENIA

### 3.1 Obraz i jakość

- **MVP (fork E1004):** zdjęcia na SD w formacie **`.epdgz`** z `process-cli` na PC (rozdzielczość panelu 1200×1600). Kadrowanie, dithering i paleta - na komputerze, nie na chipie.
- Opcjonalnie na urządzeniu: gotowe **BMP / PNG / EPDGZ** w rozmiarze panelu (bez ponownej obróbki). Dekodowanie JPEG/PNG „z telefonu” nie jest ścieżką akceptacji MVP tego forka.
- Zmierzona paleta kolorów i kalibracja (głównie tryb LAN / upstream).
- Dithering (Floyd-Steinberg i inne algorytmy już w firmware).
- Korekcja: ekspozycja, nasycenie, kontrast, cienie / światła.
- Orientacja panelu: landscape / portrait, obrót 0 / 90 / 180 / 270.
- Wyświetlanie gotowych BMP / EPDGZ (bez ponownej obróbki, jeśli w rozmiarze panelu).

### 3.2 Magazyn i rotacja lokalna

- Albumy na karcie SD (albo LittleFS na płytkach bez SD).
- Włączanie / wyłączanie albumów w rotacji.
- Rotacja losowa albo sekwencyjna.
- Harmonogram cron (jeśli zegar jest ustawiony - RTC albo wcześniej zsynchronizowany czas).
- Przycisk „następne zdjęcie” niezależnie od harmonogramu.

### 3.3 Zasilanie i sprzęt

- Deep sleep (domyślnie) - długi czas na baterii.
- Tryb always-on (wyłączony deep sleep).
- Status baterii / ładowania / USB (gdzie sprzęt to obsługuje).
- Przyciski: wake, rotate, clear (zależnie od płytki).
- Czujniki temperatury / wilgotności i RTC, jeśli obecne na płytce.

### 3.4 Sterowanie lokalne (tryb B)

- Panel WWW w LAN (`photoframe.local` / IP).
- Galeria, drag-and-drop upload, albumy.
- Ustawienia orientacji, palety, rotacji lokalnej, deep sleep.
- Opcjonalne hasło HTTP Basic.
- REST API tylko w zakresie operacji lokalnych (wyświetlanie, albumy, config bez pól sieciowych usług).

### 3.5 Instalacja i utrzymanie

- Flash po USB (web flasher / esptool).
- Konfiguracja WiFi tylko w trybie B: captive portal (QR na panelu, potem `http://192.168.4.1`) albo `wifi.txt` w katalogu głównym magazynu (linia 1: SSID, linia 2: hasło, linia 3: opcjonalna nazwa urządzenia).
- Factory reset / erase ustawień po USB.

---

## 4. Funkcje do WYCIĘCIA

### 4.1 Źródła zdjęć z sieci

- Rotacja z URL (`rotation_mode = url`).
- Pobieranie obrazów HTTP(S) (pogoda, newsy, dowolny image server).
- Companion server: Google Photos, Immich, Synology Photos, Unsplash, Pexels, Telegram, URL proxy, kolaże, nakładki daty / pogody.
- Zapisywanie pobranych obrazów do albumu Downloads.

### 4.2 Integracje zewnętrzne

- Home Assistant (`ha-esp32-photoframe`, `ha_url`).
- HA Puppet jako źródło obrazu.
- Companion app jako wymagany element (nie potrzebna do samego offline/SD).

### 4.3 AI

- Generowanie obrazów OpenAI / Gemini w web UI.
- Przechowywanie i używanie kluczy `openai_api_key` / `google_api_key`.

### 4.4 Sieć jako usługa

- OTA przez sieć (aktualizacja pozostaje tylko po USB).
- NTP jako twarda zależność działania ramki (w trybie A bez RTC harmonogram cron może nie działać - akceptowalne; przyciski działają).
- Cert pinning / Bearer token / custom headers do fetchy URL.
- Backoff nieudanych fetchy URL.

### 4.5 UI / API związane z powyższym

- Sekcje Settings: Auto Rotate URL, AI Generation, HA.
- Endpointy API: fetch URL, OTA check/update (sieciowe), sensor/HA push jeśli służą tylko integracjom online.
- Zależności build od kodu wyłącznie pod te ścieżki (do usunięcia lub wyłączenia kompilacją warunkową).

---

## 5. Zachowanie skalowania zdjęć (wymaganie UX)

Przy poziomie ustawieniu ramki i pionowym zdjęciu:

### 5.1 Skalowanie i orientacja (decyzja forka E1004)

**Upstream** przy JPEG/PNG z karty: wykrycie portretu (`height > width`), obrót 90° w prawo, skalowanie **cover**, brak letterbox; **EXIF Orientation nie jest** respektowany.

**Ten fork (MVP offline):** nie polega na tej ścieżce dla zdjęć z telefonu. Użytkownik przygotowuje **`.epdgz`** na PC (`photoframe-process`, `-d 1200x1600`, ewentualnie `--auto-orient`). Odpowiada to strategii **R2** wykonanej poza firmware (cover / kadrowanie w CLI, bez obrotu „na bok” w ramce).

Surowe JPG na SD nie są wymagane ani wspierane w kryteriach akceptacji MVP (patrz §9.1).

### 5.2 Inne strategie (poza MVP)

| Opcja | Opis | Status w forku |
|-------|------|----------------|
| R1 | Upstream: obrót 90° + cover na SD | Nie MVP |
| R2 | Cover bez obrotu treści - preprocess PC | **Przyjęte** (`.epdgz`) |
| R3 | Fit z paskami | Nie MVP |
| R4 | Wybór cover/fit w UI | Nie MVP |

---

## 6. Sprzęt w zakresie

**Pierwsza płytka docelowa tego forku:** Seeed **reTerminal E1004** (13,3", 1200×1600, SPI SD + panel na wspólnej magistrali). Build, CI i dokumentacja MVP odnoszą się do `seeedstudio_reterminal_e1004`.

Inne płytki upstream pozostają w drzewie kodu, ale nie są celem tej redukcji:

| Płytka | SD | Uwagi |
|--------|----|-------|
| Seeed reTerminal **E1004** | Tak (SPI) + flash | **MVP fork** - RTC, SHT40 |
| Waveshare PhotoPainter 7.3" | Tak (SDIO) | Poza MVP forku |
| Seeed reTerminal E1002 / E1003 | Tak (SPI) + flash | Poza MVP forku |
| M5Stack M5Paper v1.0/v1.1 | Tak (SPI) | ESP32, osobny binary |
| Seeed XIAO EE02 / EE03 / EE04 | Flash (+ SD na części) | Poza MVP forku |

---

## 7. Wymagania niefunkcjonalne

- Licencja pochodna: MIT + zachowanie not copyright (projekt + Waveshare GUI / XPowersLib).
- Build: ESP-IDF jak upstream; skrypt `build.py` dla wybranej płytki.
- Możliwość kompilacji warunkowej (`CONFIG_...`) zamiast twardego usuwania, jeśli ułatwia sync z upstream.
- Dokumentacja po polsku: jak wgrać firmware, jak ułożyć albumy na SD, jak działa rotacja i przyciski.
- Bez zależności od kont chmurowych i kluczy API do działania podstawowego.

---

## 8. Poza zakresem (na teraz)

- Nowy UI mobilny.
- Własny serwer zdjęć.
- Integracja Home Assistant.
- Generowanie AI.
- Wsparcie ekranu dotykowego M5Paper.
- Pełny rewrite spoza bazowego esp32-photoframe.

---

## 9. Kryteria akceptacji (MVP)

### 9.1 Pliki na karcie SD

- **Wymagane:** albumy z plikami **`.epdgz`** (1200×1600), przygotowanymi na PC.
- **Opcjonalnie:** `.bmp` / `.png` już w rozmiarze panelu (bez skalowania w firmware).
- **Nie w zakresie MVP:** surowe `.jpg` z telefonu na SD (brak w rotacji; użytkownik konwertuje przez `photoframe-process`).

### 9.2 Zachowanie ramki

1. Po flashu i włożeniu karty z albumem `.epdgz` ramka wyświetla zdjęcia **bez WiFi** (tryb offline).
2. Przycisk rotate (E1004: **Next**) - kolejne zdjęcie; clear (**Prev**) - wyczyszczenie panelu.
3. Deep sleep i budzenie przyciskiem lub timerem rotacji (gdy czas jest znany, RTC na E1004).
4. W buildzie domyślnym (`CONFIG_RAMKA_OFFLINE`) brak aktywnych ścieżek URL / HA / AI / OTA sieciowego.
5. Jakość obrazu jak upstream - przez preprocess na PC (dithering + paleta w CLI), nie dekoder JPEG na chipie.
6. README opisuje layout SD (`/storage/images/...`), pipeline PC i przyciski E1004.

---

## 10. Otwarte decyzje

Ustalone w tym forku (2026-12):

- [x] Tryb **A** (offline, `CONFIG_RAMKA_OFFLINE=y`) zostaje domyślnym buildem E1004 i jobem CI. Tryb **B** to osobny obraz: `./build.py --board seeedstudio_reterminal_e1004 --product lan` (overlay `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004.lan`: `CONFIG_RAMKA_OFFLINE=n`, `CONFIG_RAMKA_LAN=y`). Przełączenie profilu w istniejącym `build/` wymaga `--fullclean`.
- [x] Skalowanie: **R2 przez preprocess PC** (`.epdgz`), nie JPEG z SD
- [x] EXIF na SD: nie w MVP; orientacja w `photoframe-process` (`--auto-orient` itd.)
- [x] **process-cli zostaje**; przygotowanie EPDGZ na PC jest wymagane w MVP
- [x] Pierwsza płytka: **reTerminal E1004**
- [x] Cięcie przez **`CONFIG_RAMKA_OFFLINE` / `CONFIG_RAMKA_LAN`** + slim webapp (`VITE_RAMKA_OFFLINE`)

Pozostaje otwarte poza MVP:

- [ ] Pełny tryb B (LAN upload, pełny panel WWW) na E1004: akceptacja sprzętowa (flash, WiFi, panel, upload, rotacja, brak wywołań cloud API)
- [ ] Macierz CI wszystkich płytek z `boards.json`

---

## 11. Słownik

| Termin | Znaczenie |
|--------|-----------|
| cover | skalowanie z wypełnieniem ekranu i przycięciem nadmiaru |
| fit | całe zdjęcie w kadrze, możliwe paski tła |
| deep sleep | sen głęboki ESP32 (~µA), budzenie GPIO / timerem |
| rotation_mode storage | rotacja z lokalnego magazynu, nie z URL |
| EPDGZ | spakowany format panelu e-paper używany przez projekt |
