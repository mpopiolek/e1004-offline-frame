---
change_id: ramka-lan-mode-b
title: Tryb B LAN na E1004 (WiFi + panel lokalny)
status: implementing
created: 2026-12-05
updated: 2026-12-10
archived_at: null
---

## Notes

Tryb **B** z `WYMAGANIA.md`: WiFi tylko w sieci domowej, panel WWW i upload lokalny, **bez** URL / Home Assistant / AI / OTA przez sieć. Źródło zdjęć nadal SD + `.epdgz` (pipeline PC); domyślny build produktu pozostaje **tryb A** (`CONFIG_RAMKA_OFFLINE=y`).

Parent / kontekst: `context/changes/offline-sd-slimdown/` (flagi Kconfig, stuby, slim webapp). Akceptacja trybu A: hardware 2026-12-05.

Build docelowy trybu B (osobny flash, nie zastępuje domyślnego): `CONFIG_RAMKA_OFFLINE=n`, `CONFIG_RAMKA_LAN=y`, webapp `npm run build:lan`.