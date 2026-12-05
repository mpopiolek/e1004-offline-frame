---
change_id: pc-sd-pipeline-watch
title: PC inbox sync (skrót) JPG→epdgz and SD-ready album layout
status: impl_reviewed
created: 2026-12-05
updated: 2026-12-05
archived_at: null
---

## Notes

Brief: auto-konwersja JPG→epdgz na PC (process-cli), struktura albumów jak /storage/images, target E1004 1200x1600, deploy na SD; bez firmware i bez --serve/--upload; decyzje z context/changes/offline-sd-slimdown/change.md.

**UX (2026-12-05):** główna ścieżka to folder roboczy ze skrótem — wrzucam JPG do `inbox/`, klikam `.bat`, kopiuję `images/` na kartę (~raz na rok). Watcher w tle **nie** w MVP.

## 10. Kryteria sukcesu MVP (propozycja)

1. Wrzucenie JPG do `inbox/<album>/` → po uruchomieniu **sync** (skrót) jest `.epdgz` w `images/<album>/`.
2. Po skopiowaniu na SD ramka **pokazuje** zdjęcie w rotacji (offline, bez WiFi).
3. **Ponowne uruchomienie sync** nie psuje już przetworzonych plików (idempotencja).
4. `make test-process-cli` zielone; brak wywołań HTTP do ramki w domyślnej ścieżce.