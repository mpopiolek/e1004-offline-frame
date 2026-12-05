import fs from "fs";
import os from "os";
import path from "path";
import { describe, expect, test } from "@jest/globals";
import {
  isValidAlbumDirName,
  resolveInboxPaths,
  shouldSkipConversion,
} from "../inbox-paths.js";

describe("isValidAlbumDirName", () => {
  test("accepts Default and Wakacje", () => {
    expect(isValidAlbumDirName("Default")).toBe(true);
    expect(isValidAlbumDirName("Wakacje")).toBe(true);
  });

  test("counts UTF-8 bytes the way the firmware strlen does", () => {
    expect(isValidAlbumDirName("a".repeat(127))).toBe(true);
    expect(isValidAlbumDirName("a".repeat(128))).toBe(false);
    expect(isValidAlbumDirName("ą".repeat(63))).toBe(true);
    expect(isValidAlbumDirName("ą".repeat(64))).toBe(false);
  });

  test("rejects hidden, traversal, and separators", () => {
    expect(isValidAlbumDirName(".hidden")).toBe(false);
    expect(isValidAlbumDirName("..")).toBe(false);
    expect(isValidAlbumDirName("a/../b")).toBe(false);
    expect(isValidAlbumDirName("a/b")).toBe(false);
    expect(isValidAlbumDirName("a\\b")).toBe(false);
    expect(isValidAlbumDirName("")).toBe(false);
  });
});

describe("resolveInboxPaths", () => {
  test("maps inbox album file to images outputs", () => {
    const root = "/work";
    const resolved = resolveInboxPaths(root, "Default/photo.jpg");
    expect(resolved.album).toBe("Default");
    expect(resolved.source).toBe(
      path.join(root, "inbox", "Default", "photo.jpg"),
    );
    expect(resolved.destEpdgz).toBe(
      path.join(root, "images", "Default", "photo.epdgz"),
    );
    expect(resolved.destThumb).toBe(
      path.join(root, "images", "Default", "photo.jpg"),
    );
  });
});

describe("shouldSkipConversion", () => {
  test("false when epdgz missing", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inbox-paths-"));
    const src = path.join(dir, "a.jpg");
    fs.writeFileSync(src, "x");
    expect(
      shouldSkipConversion(src, path.join(dir, "missing.epdgz"), null, {
        requireThumb: false,
      }),
    ).toBe(false);
    fs.rmSync(dir, { recursive: true });
  });

  test("true when epdgz and thumb are newer than source", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inbox-paths-"));
    const src = path.join(dir, "photo.jpg");
    const epdgz = path.join(dir, "photo.epdgz");
    const thumb = path.join(dir, "photo-thumb.jpg");
    fs.writeFileSync(src, "source");
    fs.writeFileSync(epdgz, "epdgz");
    fs.writeFileSync(thumb, "thumb");
    const srcTime = Date.now() - 60_000;
    const outTime = Date.now();
    fs.utimesSync(src, srcTime / 1000, srcTime / 1000);
    fs.utimesSync(epdgz, outTime / 1000, outTime / 1000);
    fs.utimesSync(thumb, outTime / 1000, outTime / 1000);
    expect(shouldSkipConversion(src, epdgz, thumb)).toBe(true);
    fs.rmSync(dir, { recursive: true });
  });

  test("false when source newer than epdgz", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inbox-paths-"));
    const src = path.join(dir, "a.jpg");
    const epdgz = path.join(dir, "a.epdgz");
    fs.writeFileSync(epdgz, "old");
    fs.writeFileSync(src, "new");
    const oldTime = Date.now() - 60_000;
    fs.utimesSync(epdgz, oldTime / 1000, oldTime / 1000);
    expect(
      shouldSkipConversion(src, epdgz, null, { requireThumb: false }),
    ).toBe(false);
    fs.rmSync(dir, { recursive: true });
  });
});
