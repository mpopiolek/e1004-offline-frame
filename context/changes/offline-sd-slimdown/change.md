---
change_id: offline-sd-slimdown
title: Offline sd slimdown
status: impl_reviewed
created: 2026-12-04
updated: 2026-12-05
archived_at: null
---

## Notes

Decyzje (2026-12-04):

- Pipeline zdjęć: PC `process-cli` (JPG → `.epdgz`), potem deploy na ramkę.
- Deploy MVP: karta SD (Tryb A). LAN upload opcjonalnie później (Tryb B).
- Brak natywnego odczytu dużych JPEG (~5 MB) z SD w MVP — preprocess na PC.
- Auto-obróbka przy wrzuceniu do folderu = osobny skrypt/watcher u użytkownika, nie firmware.

Plan (2026-12-04):

- Płytka: tylko reTerminal E1004; build/CI/docs pod `seeedstudio_reterminal_e1004`.
- Zdjęcia MVP: wyłącznie `.epdgz` z PC (`-d 1200x1600`); aktualizacja §9.1 WYMAGANIA.
- `CONFIG_RAMKA_OFFLINE` (domyślnie y) + `CONFIG_RAMKA_LAN` (n); cold boot bez WiFi w offline.
- Cięcie: Kconfig/stuby + slim webapp; `process-cli --serve` zostaje w repo (poza docs MVP).
- BOOT hold forget WiFi: jak upstream.
