/**
 * Jest suite for inbox → images `sync` (runSync + photoframe-process sync).
 * Uses small panel sizes for speed except where the 1200x1600 default is
 * asserted via --help / option defaults. No HTTP to a frame.
 */

import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { gunzipSync } from "zlib";
import { describe, expect, test, beforeEach, afterEach } from "@jest/globals";
import { applyPresetDefaults, buildProcessOptions } from "../cli-options.js";
import {
  runSync,
  normalizeWorkspaceRoot,
  SYNC_DEFAULT_WIDTH,
  SYNC_DEFAULT_HEIGHT,
  FAILED_DIR_NAME,
} from "../sync.js";
import { runCli } from "./helpers/fake-device.js";
import { gradientCanvas, unpackNibbles } from "./helpers/images.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SYNC_SRC = path.join(__dirname, "..", "sync.js");

let tmpDir;
const tmp = (...p) => path.join(tmpDir, ...p);
const cli = (args, opts = {}) => runCli(args, { cwd: tmpDir, ...opts });

function pngBuffer(width = 80, height = 50) {
  return gradientCanvas(width, height).toBuffer("image/png");
}

function makeInbox(albums) {
  for (const [album, files] of Object.entries(albums)) {
    fs.mkdirSync(tmp("inbox", album), { recursive: true });
    for (const [name, buf] of Object.entries(files)) {
      fs.writeFileSync(tmp("inbox", album, name), buf);
    }
  }
}

function smallProcessOptions(overrides = {}) {
  const options = {
    displayWidth: 40,
    displayHeight: 24,
    format: "epdgz",
    ...overrides,
  };
  const { presetParams } = applyPresetDefaults(options);
  return buildProcessOptions(options, null, presetParams);
}

function mtimeMs(file) {
  return fs.statSync(file).mtimeMs;
}

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "photoframe-sync-"));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("normalizeWorkspaceRoot", () => {
  test("strips a trailing quote left by Windows %~dp0 quoting", () => {
    const cleaned = normalizeWorkspaceRoot(`${tmpDir}"`);
    expect(cleaned).toBe(path.resolve(tmpDir));
  });
});

describe("runSync", () => {
  test("finds inbox when root still has a trailing quote", async () => {
    makeInbox({ Default: { "foo.png": pngBuffer() } });
    const result = await runSync(`${tmpDir}"`, {
      processOptions: smallProcessOptions(),
      log: () => {},
    });
    expect(result.converted).toBe(1);
    expect(fs.existsSync(tmp("images", "Default", "foo.epdgz"))).toBe(true);
  });

  test("converts inbox album images to epdgz + thumbnail", async () => {
    makeInbox({
      Default: {
        "foo.png": pngBuffer(),
        "notes.txt": "skip",
      },
    });
    const logs = [];
    const result = await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: (m) => logs.push(m),
    });
    expect(result).toMatchObject({ converted: 1, skipped: 0, errors: 0 });
    const epdgz = tmp("images", "Default", "foo.epdgz");
    const thumb = tmp("images", "Default", "foo.jpg");
    expect(fs.existsSync(epdgz)).toBe(true);
    expect(fs.existsSync(thumb)).toBe(true);
    const raw = gunzipSync(fs.readFileSync(epdgz));
    expect(raw.length).toBe((40 * 24) / 2);
    expect(unpackNibbles(raw, 40, 24).length).toBe(40 * 24);
    expect(fs.existsSync(tmp("inbox", "Default", "foo.png"))).toBe(true);
  });

  test("second run skips outputs that are at least as new as the source", async () => {
    makeInbox({ Default: { "foo.png": pngBuffer() } });
    await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: () => {},
    });
    const epdgz = tmp("images", "Default", "foo.epdgz");
    const thumb = tmp("images", "Default", "foo.jpg");
    const epdgzTime = mtimeMs(epdgz);
    const thumbTime = mtimeMs(thumb);
    const logs = [];
    const result = await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: (m) => logs.push(m),
    });
    expect(result.converted).toBe(0);
    expect(result.skipped).toBe(1);
    expect(result.errors).toBe(0);
    expect(logs.some((l) => l.includes("skip Default/foo.png"))).toBe(true);
    expect(mtimeMs(epdgz)).toBe(epdgzTime);
    expect(mtimeMs(thumb)).toBe(thumbTime);
  });

  test("quarantines a broken image under inbox/_failed/<album>/", async () => {
    makeInbox({
      Travel: {
        "ok.png": pngBuffer(),
        "broken.png": "not an image",
      },
    });
    const result = await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: () => {},
      error: () => {},
    });
    expect(result.converted).toBe(1);
    expect(result.errors).toBe(1);
    expect(fs.existsSync(tmp("inbox", "Travel", "ok.png"))).toBe(true);
    expect(fs.existsSync(tmp("inbox", "Travel", "broken.png"))).toBe(false);
    expect(
      fs.existsSync(tmp("inbox", FAILED_DIR_NAME, "Travel", "broken.png")),
    ).toBe(true);
    expect(fs.existsSync(tmp("images", "Travel", "broken.epdgz"))).toBe(false);
  });

  test("rejects an unsupported format before moving any inbox file", async () => {
    makeInbox({ Default: { "foo.png": pngBuffer() } });
    fs.mkdirSync(tmp("images", "Default"), { recursive: true });
    fs.writeFileSync(tmp("images", "Default", "foo.epdgz"), "keep");
    await expect(
      runSync(tmpDir, {
        processOptions: smallProcessOptions({ format: "tiff" }),
        log: () => {},
      }),
    ).rejects.toThrow("Unsupported format: tiff");
    expect(fs.existsSync(tmp("inbox", "Default", "foo.png"))).toBe(true);
    expect(fs.readFileSync(tmp("images", "Default", "foo.epdgz"), "utf8")).toBe(
      "keep",
    );
    expect(fs.existsSync(tmp("inbox", FAILED_DIR_NAME))).toBe(false);
  });

  test("a failed rerun keeps the previous outputs and quarantines the source", async () => {
    makeInbox({ Default: { "foo.png": pngBuffer() } });
    await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: () => {},
    });
    const epdgz = tmp("images", "Default", "foo.epdgz");
    const thumb = tmp("images", "Default", "foo.jpg");
    const keptEpdgz = fs.readFileSync(epdgz);
    const keptThumb = fs.readFileSync(thumb);
    fs.writeFileSync(tmp("inbox", "Default", "foo.png"), "not an image");
    const result = await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: () => {},
      error: () => {},
    });
    expect(result.errors).toBe(1);
    expect(result.converted).toBe(0);
    expect(fs.existsSync(tmp("inbox", "Default", "foo.png"))).toBe(false);
    expect(
      fs.existsSync(tmp("inbox", FAILED_DIR_NAME, "Default", "foo.png")),
    ).toBe(true);
    expect(fs.readFileSync(epdgz)).toEqual(keptEpdgz);
    expect(fs.readFileSync(thumb)).toEqual(keptThumb);
  });

  test("two files with the same stem are an error and write nothing", async () => {
    makeInbox({
      Default: {
        "photo.jpg": pngBuffer(),
        "photo.png": pngBuffer(),
      },
    });
    const logs = [];
    const result = await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: (m) => logs.push(String(m)),
      error: () => {},
    });
    expect(result.errors).toBe(2);
    expect(result.converted).toBe(0);
    expect(fs.existsSync(tmp("images", "Default", "photo.epdgz"))).toBe(false);
    expect(fs.existsSync(tmp("inbox", "Default", "photo.jpg"))).toBe(true);
    expect(fs.existsSync(tmp("inbox", "Default", "photo.png"))).toBe(true);
    expect(logs.some((l) => l.startsWith("collision "))).toBe(true);
  });

  test("a same-stem newcomer does not replace an existing output", async () => {
    makeInbox({ Default: { "photo.jpg": pngBuffer() } });
    await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: () => {},
    });
    const epdgz = tmp("images", "Default", "photo.epdgz");
    const kept = fs.readFileSync(epdgz);
    fs.writeFileSync(tmp("inbox", "Default", "photo.png"), pngBuffer());
    const result = await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: () => {},
      error: () => {},
    });
    expect(result.errors).toBe(2);
    expect(result.converted).toBe(0);
    expect(fs.readFileSync(epdgz)).toEqual(kept);
    expect(fs.existsSync(tmp("inbox", "Default", "photo.jpg"))).toBe(true);
    expect(fs.existsSync(tmp("inbox", "Default", "photo.png"))).toBe(true);
  });

  test("quarantine keeps an existing _failed file and uses a unique name", async () => {
    makeInbox({ Travel: { "broken.png": "not an image" } });
    fs.mkdirSync(tmp("inbox", FAILED_DIR_NAME, "Travel"), { recursive: true });
    fs.writeFileSync(
      tmp("inbox", FAILED_DIR_NAME, "Travel", "broken.png"),
      "already there",
    );
    const result = await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: () => {},
      error: () => {},
    });
    expect(result.errors).toBe(1);
    expect(
      fs.readFileSync(
        tmp("inbox", FAILED_DIR_NAME, "Travel", "broken.png"),
        "utf8",
      ),
    ).toBe("already there");
    expect(
      fs.existsSync(tmp("inbox", FAILED_DIR_NAME, "Travel", "broken-1.png")),
    ).toBe(true);
  });

  test("does not treat _failed as an album", async () => {
    makeInbox({
      Default: { "foo.png": pngBuffer() },
      [FAILED_DIR_NAME]: { "already.png": pngBuffer() },
    });
    const result = await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: () => {},
    });
    expect(result.converted).toBe(1);
    expect(fs.existsSync(tmp("images", FAILED_DIR_NAME))).toBe(false);
  });

  test("lists invalid album names without converting them", async () => {
    makeInbox({
      Default: { "foo.png": pngBuffer() },
      ".hidden": { "x.png": pngBuffer() },
    });
    const logs = [];
    const result = await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      log: (m) => logs.push(m),
    });
    expect(result.converted).toBe(1);
    expect(result.invalidAlbums).toEqual([".hidden"]);
    expect(logs.some((l) => l.includes("invalid album: .hidden"))).toBe(true);
    expect(fs.existsSync(tmp("images", ".hidden"))).toBe(false);
  });

  test("dry-run lists convert/skip/invalid and writes nothing", async () => {
    makeInbox({
      Default: { "foo.png": pngBuffer() },
      ".hidden": { "x.png": pngBuffer() },
    });
    fs.mkdirSync(tmp("images", "Default"), { recursive: true });
    const epdgz = tmp("images", "Default", "foo.epdgz");
    const thumb = tmp("images", "Default", "foo.jpg");
    fs.writeFileSync(epdgz, "old");
    fs.writeFileSync(thumb, "old");
    const srcTime = Date.now() - 60_000;
    const outTime = Date.now();
    fs.utimesSync(
      tmp("inbox", "Default", "foo.png"),
      srcTime / 1000,
      srcTime / 1000,
    );
    fs.utimesSync(epdgz, outTime / 1000, outTime / 1000);
    fs.utimesSync(thumb, outTime / 1000, outTime / 1000);

    makeInbox({ Wakacje: { "new.png": pngBuffer() } });

    const logs = [];
    const result = await runSync(tmpDir, {
      processOptions: smallProcessOptions(),
      dryRun: true,
      log: (m) => logs.push(String(m)),
    });
    expect(result.skipped).toBe(1);
    expect(result.converted).toBe(1);
    expect(result.invalidAlbums).toEqual([".hidden"]);
    expect(logs.some((l) => l.startsWith("skip "))).toBe(true);
    expect(logs.some((l) => l.startsWith("convert "))).toBe(true);
    expect(logs.some((l) => l.includes("invalid album: .hidden"))).toBe(true);
    expect(logs.some((l) => l.includes("dry-run"))).toBe(true);
    expect(fs.existsSync(tmp("images", "Wakacje"))).toBe(false);
    expect(fs.readFileSync(epdgz, "utf8")).toBe("old");
  });

  test("throws when inbox/ is missing", async () => {
    await expect(
      runSync(tmpDir, { processOptions: smallProcessOptions(), log: () => {} }),
    ).rejects.toThrow("inbox/ not found");
  });

  test("has no HTTP, upload, or serve imports", () => {
    const src = fs.readFileSync(SYNC_SRC, "utf8");
    expect(src).not.toContain("form-data");
    expect(src).not.toContain("./server.js");
    expect(src).not.toContain("./device-config.js");
    expect(src).not.toMatch(/from ["']http["']/);
    expect(src).not.toContain("fetchDevice");
    expect(src).not.toContain("uploadToDevice");
  });
});

describe("photoframe-process sync", () => {
  test("help documents 1200x1600 defaults and omits upload/serve/host", async () => {
    const r = await cli(["sync", "--help"]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("sync");
    expect(r.stdout).toContain(String(SYNC_DEFAULT_WIDTH));
    expect(r.stdout).toContain(String(SYNC_DEFAULT_HEIGHT));
    expect(r.stdout).toContain("--dry-run");
    expect(r.stdout).not.toContain("--upload");
    expect(r.stdout).not.toContain("--serve");
    expect(r.stdout).not.toContain("--host");
  });

  test("rejects --upload as an unknown option", async () => {
    makeInbox({ Default: { "foo.png": pngBuffer() } });
    const r = await cli(["sync", tmpDir, "--upload"]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("unknown option '--upload'");
  });

  test("converts and exits 0; a second run reports skipped", async () => {
    makeInbox({ Default: { "foo.png": pngBuffer() } });
    const first = await cli(["sync", tmpDir, "-d", "40x24"]);
    expect(first.status).toBe(0);
    expect(first.stdout).toContain("Converted: 1");
    expect(fs.existsSync(tmp("images", "Default", "foo.epdgz"))).toBe(true);
    expect(fs.existsSync(tmp("images", "Default", "foo.jpg"))).toBe(true);

    const epdgzTime = mtimeMs(tmp("images", "Default", "foo.epdgz"));
    const second = await cli(["sync", tmpDir, "-d", "40x24"]);
    expect(second.status).toBe(0);
    expect(second.stdout).toContain("Skipped: 1");
    expect(second.stdout).toContain("Converted: 0");
    expect(mtimeMs(tmp("images", "Default", "foo.epdgz"))).toBe(epdgzTime);
  });

  test("exits 1 when a file fails conversion", async () => {
    makeInbox({ Default: { "broken.png": "not an image" } });
    const r = await cli(["sync", tmpDir, "-d", "40x24"]);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("Errors: 1");
    expect(
      fs.existsSync(tmp("inbox", FAILED_DIR_NAME, "Default", "broken.png")),
    ).toBe(true);
  });

  test("rejects a bad -d value", async () => {
    makeInbox({ Default: { "foo.png": pngBuffer() } });
    const r = await cli(["sync", tmpDir, "-d", "big"]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("Invalid dimension format");
  });
});
