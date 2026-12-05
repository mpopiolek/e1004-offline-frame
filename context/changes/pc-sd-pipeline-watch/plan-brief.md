# PC inbox → epdgz (klik / sync → SD) — Krótki plan

> Pełny plan: `context/changes/pc-sd-pipeline-watch/plan.md`
> Badania (parent): `context/changes/offline-sd-slimdown/research.md`

## Co i dlaczego

Ramka offline potrzebuje **`.epdgz` na karcie SD**, nie surowych JPG. Zamiast programu działającego cały czas w tle, użytkownik **raz na jakiś czas** wrzuca zdjęcia do `inbox/`, **klika skrót** i kopiuje gotowy folder `images/` na kartę — bez WiFi i bez `--serve` / `--upload`.

## Punkt wyjścia

`photoframe-process` umie batch po albumach, ale nie ma mapowania `inbox → images`, idempotencji ani gotowego folderu ze skrótem Windows.

## Pożądany stan końcowy

Folder `Ramka-zdjecia` z `inbox/`, `images/` i `Konwertuj-na-ramke.bat`. Po kliknięciu — konwersja pod E1004 (1200×1600). Drugie kliknięcie nie niszczy gotowych plików. `make test-process-cli` zielone.

## Kluczowe podjęte decyzje

| Decyzja | Wybór | Dlaczego (1 zdanie) | Źródło |
|--------|--------|---------------------|--------|
| UX główny | Skrót `.bat` → jednorazowy `sync` | Deploy ~raz na rok; prostsze niż watcher | Plan (sesja 2026-12-05) |
| Układ folderów | `inbox/<Album>/` → `images/<Album>/` | Oddziela JPG od gotowej SD | Plan |
| Watcher | Poza MVP | Niepotrzebny przy rzadkim użyciu | Plan |
| Idempotencja | Pomiń gdy `mtime(epdgz) ≥ mtime(jpg)` (+ thumb) | Bezpieczne ponowne kliknięcie | Plan |
| Miniatury | `.epdgz` + `.jpg` | Jak obecny CLI | Plan |
| Interfejs CLI | Subkomenda `sync` w `cli.js` | Testowalne, jeden bin | Plan |
| Panel E1004 | Domyślnie `-d 1200x1600` | Bez HTTP / exportu z ramki | Plan / Badania |
| Błędy | `inbox/_failed/<Album>/` | Klik kończy się, widać śmieci | Plan |

## Zakres

**W zakresie:**
- `sync`, `inbox-paths`, `pipeline-file`, szablon workspace + `.bat` + `JAK-UZYC.txt`
- Testy Jest, README

**Poza zakresem:**
- `watch`, chokidar, firmware, `--serve` / `--upload`, zapis na SD z PC

## Architektura / Podejście

```
inbox/<Album>/foo.jpg  --(klik .bat → sync)-->  images/<Album>/foo.epdgz (+ foo.jpg)
                                                          |
                                    kopia ręczna na kartę  v
                                              /storage/images/<Album>/...
```

## Fazy w skrócie

| Faza | Co dostarcza | Kluczowe ryzyko |
|------|----------------|-----------------|
| 1. Kontrakt pipeline | Moduły + idempotencja | Regresja batch |
| 2. Subkomenda sync | Jednorazowa konwersja inbox→images | Exit code / komunikaty pod `.bat` |
| 3. Szablon + docs | Skrót Windows + testy | Ścieżka do Node/cli na PC użytkownika |

**Wymagania wstępne:** Node ≥18, jednorazowe `npm ci` w `process-cli`; firmware offline do testu SD.

**Szacowany wysiłek:** ~2 sesje w 3 fazach (prościej niż watcher).

## Otwarte ryzyka i założenia

- Użytkownik musi **raz** ustawić ścieżkę do CLI (`Ustaw-sciezke-cli.bat` lub instalacja globalna).
- Albumy ≠ `Default` mogą wymagać włączenia na ramce.

## Kryteria sukcesu (podsumowanie)

- JPG w `inbox/` → po kliknięciu gotowe pliki w `images/`
- Kopia na SD → rotacja offline
- Ponowne kliknięcie nie psuje wyjść
- `make test-process-cli` bez HTTP do ramki