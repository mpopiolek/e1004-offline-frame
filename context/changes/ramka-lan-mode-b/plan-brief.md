# Tryb B LAN (E1004) — Krótki plan

> Pełny plan: `context/changes/ramka-lan-mode-b/plan.md`  
> Badania: `context/changes/ramka-lan-mode-b/research.md`

## Co i dlaczego

Po udanym **trybie A** (offline, SD, przyciski) dodajemy **opcjonalny build LAN**: ramka łączy się z domowym WiFi, konfiguracja i galeria w przeglądarce, nadal **bez chmury** (URL, HA, AI, OTA po sieci). Domyślny produkt na E1004 pozostaje offline.

## Punkt wyjścia

Flagi `CONFIG_RAMKA_OFFLINE` / `CONFIG_RAMKA_LAN` istnieją; LAN **nie steruje** kodem C. `OFFLINE=n` odtwarza upstream. Webapp ma `build:lan` i `VITE_RAMKA_LAN`, ale UI nie ma pełnego kontraktu „LAN product”. `build.py` nie buduje LAN.

## Pożądany stan końcowy

Osobny flash / sdkconfig overlay **E1004 LAN**: provisioning WiFi, `http://<ip>` lub mDNS, ustawienia albumów i rotacji ze storage, upload plików do `/storage`, rotacja `.epdgz` + przyciski. Brak aktywnych ścieżek URL/HA/AI/HTTPS OTA. Dokumentacja: jak zbudować i wgrać build LAN obok buildu offline.

## Kluczowe decyzje (propozycja)

| Decyzja | Wybór | Dlaczego |
|---------|--------|----------|
| Profil compile-time | `OFFLINE=n`, `LAN=y` | Zgodne z Kconfig i `WYMAGANIA` tryb B |
| Domyślny produkt | Nadal `OFFLINE=y` na E1004 | Nie psuć obecnych użytkowników SD-only |
| Choke-point C | `ramka_wake_network.c` + `CONFIG_RAMKA_LAN` | Jedno miejsce na „czy włączamy sieć / URL” |
| Moduły sieciowe | LAN: `http_server`, WiFi; **bez** `ha_*`, `ota_manager`, `cert_pin` | §4 WYMAGANIA — wycięte usługi |
| Rotacja | Wymuszona / domyślna `storage` w LAN | Bez fetch URL |
| Webapp | `build:lan` + kontrakt UI jak offline dla cloud paneli | Mniejszy embed, spójne API |
| Build | `boards/sdkconfig.defaults.seeedstudio_reterminal_e1004.lan` + `build.py --profile lan` (nazwa do ustalenia w planie) | Powtarzalny build |
| MVP upload | Tak — drag-and-drop / POST jak upstream, bez `--serve` | §3.4 WYMAGANIA |
| Przyciski E1004 | Zachować mapowanie trybu A na razie; osobna zmiana UX (lewo=prev) | Poza minimalnym LAN MVP |

## Zakres

**W zakresie:** profil LAN firmware + webapp + build/docs + testy host/webapp + ręczna akceptacja E1004 (WiFi, panel, upload, rotacja SD).

**Poza zakresem:** JPEG z SD na chipie; macierz wszystkich płytek; pełny upstream parity; zmiana mapowania przycisków.

## Fazy w skrócie

| Faza | Dostarcza |
|------|-----------|
| 1 | `CONFIG_RAMKA_LAN` w C + CMake (LAN bez HA/OTA) |
| 2 | Cold boot / wake / provisioning pod LAN |
| 3 | HTTP: ukryć/wyciąć endpointy cloud w buildzie LAN |
| 4 | Webapp `build:lan` + embed + `build.py` |
| 5 | Docs + akceptacja hardware |