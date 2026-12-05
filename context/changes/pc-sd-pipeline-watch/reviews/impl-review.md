<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: PC inbox → epdgz (klik / sync → SD)

- **Plan**: context/changes/pc-sd-pipeline-watch/plan.md
- **Scope**: Phase 3 of 3 (full plan; phases 1–3 complete)
- **Date**: 2026-12-05
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 2 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | WARNING |
| Scope Discipline | PASS |
| Safety & Quality | WARNING |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | PASS |

## Findings

### F1 — Cmd metacharacters in the shortcut path

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: process-cli/templates/ramka-sd-workspace/Konwertuj-na-ramke.bat:24
- **Detail**: `%CLI_PATH%` and `%INPUT%` / `%ABS%` are expanded inside `if ( ... )` blocks and in unquoted `echo`. A `)` in a path such as `process-cli (2)\cli.js` closes the block and cmd exits before `node` runs. An unquoted `echo %ABS%` treats `&` and `|` as command separators. The quoted `node "%CLI_PATH%"` line itself is fine. `echo(!ABS!)` on the save line is safe for `&` but drops `!` in the path.
- **Fix A ⭐ Recommended**: Enable delayed expansion only around the tests and echoes, and use quoted `!VAR!`. Do not strip quotes with `%VAR:"=%`.
  - Strength: The shortcut keeps working for `Program Files (x86)` and folder names that contain `&`.
  - Tradeoff: A path that contains `!` is still mangled unless `!` is escaped before delayed expansion.
  - Confidence: HIGH — this is standard cmd parse order, and the unquoted echoes are in both bats.
  - Blind spot: Did not re-run the bats with a parentheses path after this review.
- **Fix B**: Document in JAK-UZYC.txt that the CLI path must not contain `( ) & | !`.
  - Strength: No bat rewrite.
  - Tradeoff: A copied folder named `process-cli (2)` still fails with a cryptic cmd error.
  - Confidence: MEDIUM — users will hit `(2)` copies more often than `&`.
  - Blind spot: None significant.
- **Decision**: FIXED via Fix A

### F2 — A failed rerun deletes the last good output and quarantines the JPG

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: process-cli/sync.js:168
- **Detail**: The per-file catch always unlinks `destEpdgz` and the thumbnail, then renames the inbox file into `inbox/_failed`. That matches a first-time bad image. On a rerun, a conversion error removes the previous good `.epdgz` and `.jpg`. An unsupported `--format` throws in `pipeline-file.js` after decode and before the new file is written, so every source JPG is still moved to `_failed` even though the old outputs may remain under the previous extension. The plan only asked to quarantine a failed source, not to destroy the last good card file.
- **Fix A ⭐ Recommended**: Reject a format other than epdgz, png, or bmp once, before the album loop. In the catch, delete an output only if this attempt created it.
  - Strength: A bad flag or a failed rerun no longer wipes the last good file or sweeps every JPG into `_failed`.
  - Tradeoff: A crash between writing the epdgz and the thumb can still leave a partial pair; skip logic may then treat it as fresh.
  - Confidence: HIGH — the catch and the format throw are in the current code.
  - Blind spot: Did not add a regression test yet.
- **Fix B**: Write the epdgz and the thumb to temp names and rename them into place only after both exist. On failure, delete only the temps.
  - Strength: The previous good pair stays intact even if the process dies mid-write.
  - Tradeoff: Larger change in `pipeline-file.js`, which the batch command also uses.
  - Confidence: MEDIUM — correct, but it touches the shared pipeline.
  - Blind spot: Have not checked every caller of `processImageFile` for assumptions about the final path existing mid-call.
- **Decision**: FIXED via Fix A

### F3 — Two inbox files with the same stem share one output

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: process-cli/inbox-paths.js:43
- **Detail**: `photo.jpg` and `photo.png` in one album both resolve to `images/<album>/photo.epdgz` and `photo.jpg`. Directory order decides which pixels remain. The next sync sees both sources as older than that pair and skips them, so one photo never reaches the card while the summary can still say converted 2. The plan's layout is `<stem>.epdgz` and does not mention this collision.
- **Fix A ⭐ Recommended**: If the destination exists and this source would overwrite a different file's output, count an error, leave both sources in inbox, and do not replace the existing outputs.
  - Strength: Keeps the planned `photo.epdgz` names and makes the loss visible.
  - Tradeoff: The user must rename one file before both can convert.
  - Confidence: HIGH — `baseName` is `path.basename` without the extension.
  - Blind spot: Have not checked whether the batch folder command has the same stem collision.
- **Fix B**: Put the source extension in the stem (`photo.jpg.epdgz`).
  - Strength: Both files convert with no manual rename.
  - Tradeoff: Output names no longer match the plan's `foo.epdgz` example.
  - Confidence: MEDIUM — firmware accepts the extension `.epdgz` regardless of the stem.
  - Blind spot: Have not confirmed the frame UI shows the longer name cleanly.
- **Decision**: FIXED via Fix A

### F4 — Album name length counts JS characters, firmware counts bytes

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: process-cli/inbox-paths.js:11
- **Detail**: `isValidAlbumDirName` uses `name.length` (UTF-16 code units). `album_name_is_valid` uses `strlen` (bytes), both with a limit of 127. ASCII names match. A long Polish folder name can pass sync and still be rejected on the frame once the UTF-8 size exceeds 127 bytes.
- **Fix**: Compare `Buffer.byteLength(name, "utf8")` with 127.
- **Decision**: FIXED

### F5 — Coverage target was not run on this machine

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: N/A
- **Detail**: `npm test` passed (8 suites, 194 tests) and `npm run format:check` in process-cli passed. `make` and `clang-format` are not installed here, so `make test-process-cli` and `make format-check` were not run. `npm run test:coverage` exits immediately on Node 25 because c8 loads yargs as ESM. CI uses Node 18 and 22. No product test failed.
- **Fix**: Re-run `make test-process-cli` on Node 18 or 22 before relying on the coverage gate.
- **Decision**: SKIPPED
