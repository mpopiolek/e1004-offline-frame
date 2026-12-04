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

- Dekodowanie JPEG i PNG na urządzeniu.
- Zmierzona paleta kolorów i kalibracja.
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
- Konfiguracja WiFi tylko jeśli tryb B jest włączony (captive portal / `wifi.txt` / app - do decyzji przy implementacji).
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

### 5.1 Odczyt JPEG/PNG bezpośrednio z karty (ścieżka firmware)

Obecne zachowanie upstream (do świadomej decyzji przy forkach):

1. Wykrycie portretu po wymiarach pikseli (`height > width`).
2. Obrót o 90° w prawo.
3. Skalowanie **cover** (wypełnienie całego ekranu + crop na środku).
4. **Brak letterbox** (fit z paskami).
5. EXIF Orientation **nie jest** respektowany w tej ścieżce - liczą się surowe wymiary pliku.

### 5.2 Wymaganie dla wersji offline/SD

Do potwierdzenia przy implementacji (wybrać jedną strategię):

| Opcja | Opis | Rekomendacja wstępna |
|-------|------|----------------------|
| R1 | Zachować upstream: obrót 90° + cover + crop | Prostsze, zgodne z kodem |
| R2 | Cover bez obracania treści „na bok” - pion w poziomie z crop góra/dół | Naturalniejsze dla zdjęć z telefonu |
| R3 | Fit (całe zdjęcie + paski bieli/czerni) | Zero utraty kadru |
| R4 | Ustawienie użytkownika: cover / fit (jak w web UI) | Najwięcej pracy |

**Otwarte:** czy w trybie offline respektować EXIF Orientation przy JPEG z telefonu.

---

## 6. Sprzęt w zakresie

Priorytet: płytki **z kartą SD**.

| Płytka | SD | Uwagi |
|--------|----|-------|
| Waveshare PhotoPainter 7.3" | Tak (SDIO) | Główny kandydat |
| Seeed reTerminal E1002 / E1003 / E1004 | Tak (SPI) + flash | RTC + SHT40 na części modeli |
| M5Stack M5Paper v1.0/v1.1 | Tak (SPI) | Osobny binary (ESP32, nie S3) |
| Seeed XIAO EE02 / EE03 / EE04 | Nie (tylko flash) | Poza zakresem „tylko karta”, chyba że osobny wariant „flash-only” |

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

1. Po flashu i włożeniu karty SD z albumem JPEG/PNG ramka wyświetla zdjęcia bez WiFi.
2. Przycisk rotate przełącza na kolejne zdjęcie; clear czyści panel (gdzie sprzęt ma przycisk).
3. Deep sleep działa; urządzenie budzi się przyciskiem lub timerem rotacji (gdy czas jest znany).
4. W buildzie nie ma aktywnej ścieżki URL fetch / HA / AI / OTA sieciowego (kod usunięty albo wyłączony).
5. Jakość obrazu lokalnego JPEG/PNG jest porównywalna z upstream (dithering + paleta).
6. README projektu opisuje layout karty SD i obsługiwane płytki.

---

## 10. Otwarte decyzje

- [ ] Tryb A (bez WiFi) vs B (LAN) jako domyślny MVP
- [ ] Strategia skalowania pionowych zdjęć (R1–R4)
- [ ] Czy respektować EXIF Orientation offline
- [ ] Czy zostawić process-cli / przygotowanie BMP/EPDGZ na PC
- [ ] Która płytka jest pierwszą docelową (PhotoPainter vs reTerminal vs M5Paper)
- [ ] Kompilacja warunkowa vs fizyczne wycięcie kodu

---

## 11. Słownik

| Termin | Znaczenie |
|--------|-----------|
| cover | skalowanie z wypełnieniem ekranu i przycięciem nadmiaru |
| fit | całe zdjęcie w kadrze, możliwe paski tła |
| deep sleep | sen głęboki ESP32 (~µA), budzenie GPIO / timerem |
| rotation_mode storage | rotacja z lokalnego magazynu, nie z URL |
| EPDGZ | spakowany format panelu e-paper używany przez projekt |
