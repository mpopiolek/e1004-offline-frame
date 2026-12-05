import fs from "fs";
import path from "path";
import { isImageFile, processImageFile } from "./pipeline-file.js";
import {
  isValidAlbumDirName,
  resolveInboxPaths,
  shouldSkipConversion,
} from "./inbox-paths.js";

export const SYNC_DEFAULT_WIDTH = 1200;
export const SYNC_DEFAULT_HEIGHT = 1600;
export const FAILED_DIR_NAME = "_failed";
export const PROGRESS_EVERY = 25;

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function uniqueDestPath(destPath) {
  if (!fs.existsSync(destPath)) {
    return destPath;
  }
  const ext = path.extname(destPath);
  const stem = destPath.slice(0, destPath.length - ext.length);
  let n = 1;
  let candidate;
  do {
    candidate = `${stem}-${n}${ext}`;
    n += 1;
  } while (fs.existsSync(candidate));
  return candidate;
}

function quarantineSource(root, album, filename) {
  const source = path.join(root, "inbox", album, filename);
  const destDir = path.join(root, "inbox", FAILED_DIR_NAME, album);
  ensureDir(destDir);
  const dest = uniqueDestPath(path.join(destDir, filename));
  fs.renameSync(source, dest);
  return dest;
}

function removeIfExists(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

/**
 * Windows `sync "%~dp0"` leaves a trailing `"` because `%~dp0` ends with `\`
 * and `\"` is eaten as an escaped quote. Strip stray quotes before resolve.
 */
export function normalizeWorkspaceRoot(root) {
  let s = String(root ?? "").trim();
  s = s.replace(/^["']+|["']+$/g, "");
  return path.resolve(s);
}

/**
 * One-shot inbox → images conversion.
 * @param {string} root Workspace root containing `inbox/`
 * @param {object} options
 * @param {object} options.processOptions From `buildProcessOptions(..., null, ...)`
 * @param {boolean} [options.dryRun]
 * @param {function} [options.log]
 * @param {function} [options.error]
 * @returns {Promise<{ converted: number, skipped: number, errors: number, invalidAlbums: string[] }>}
 */
export async function runSync(
  root,
  {
    processOptions,
    dryRun = false,
    log = console.log,
    error = console.error,
  } = {},
) {
  if (!processOptions) {
    throw new Error("processOptions is required");
  }

  const resolvedRoot = normalizeWorkspaceRoot(root);
  const inboxDir = path.join(resolvedRoot, "inbox");
  if (!fs.existsSync(inboxDir) || !fs.statSync(inboxDir).isDirectory()) {
    throw new Error(`inbox/ not found under ${resolvedRoot}`);
  }

  const format = processOptions.format || "epdgz";
  if (!["epdgz", "png", "bmp"].includes(format)) {
    throw new Error(
      `Unsupported format: ${format}. Use 'epdgz', 'png', or 'bmp'`,
    );
  }
  const requireThumb = processOptions.generateThumbnail !== false;
  const summary = {
    converted: 0,
    skipped: 0,
    errors: 0,
    invalidAlbums: [],
  };

  const albums = fs
    .readdirSync(inboxDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  if (albums.filter((name) => name !== FAILED_DIR_NAME).length === 0) {
    log("No albums found in inbox/");
  }

  let processedInAlbum = 0;

  for (const album of albums) {
    if (album === FAILED_DIR_NAME) {
      continue;
    }
    if (!isValidAlbumDirName(album)) {
      summary.invalidAlbums.push(album);
      log(`invalid album: ${album}`);
      continue;
    }

    const albumInbox = path.join(inboxDir, album);
    const files = fs.readdirSync(albumInbox).filter(isImageFile);
    if (files.length === 0) {
      continue;
    }

    const byStem = new Map();
    for (const filename of files) {
      const stem = path.basename(filename, path.extname(filename));
      const names = byStem.get(stem) || [];
      names.push(filename);
      byStem.set(stem, names);
    }
    const collisions = new Set();
    for (const [, names] of byStem) {
      if (names.length < 2) {
        continue;
      }
      for (const name of names) {
        collisions.add(name);
      }
      summary.errors += names.length;
      error(`ERROR stem collision in ${album}: ${names.join(", ")}`);
    }

    if (!dryRun) {
      ensureDir(path.join(resolvedRoot, "images", album));
    }

    processedInAlbum = 0;
    for (const filename of files) {
      const relative = path.posix.join(album, filename);
      if (collisions.has(filename)) {
        log(`collision ${relative}`);
        continue;
      }
      const paths = resolveInboxPaths(resolvedRoot, relative, format);
      const skip = shouldSkipConversion(
        paths.source,
        paths.destEpdgz,
        paths.destThumb,
        { requireThumb },
      );

      if (skip) {
        summary.skipped += 1;
        log(`skip ${relative}`);
        continue;
      }

      if (dryRun) {
        summary.converted += 1;
        log(`convert ${relative}`);
        continue;
      }

      processedInAlbum += 1;
      if (processedInAlbum === 1 || processedInAlbum % PROGRESS_EVERY === 0) {
        log(`  [${processedInAlbum}/${files.length}] ${album}`);
      }

      const epdgzExisted = fs.existsSync(paths.destEpdgz);
      const thumbExisted =
        requireThumb &&
        Boolean(paths.destThumb) &&
        fs.existsSync(paths.destThumb);
      try {
        await processImageFile(
          paths.source,
          paths.destEpdgz,
          paths.destThumb,
          processOptions,
          null,
        );
        summary.converted += 1;
      } catch (err) {
        summary.errors += 1;
        error(`ERROR processing ${relative}: ${err.message}`);
        if (!epdgzExisted) {
          removeIfExists(paths.destEpdgz);
        }
        if (requireThumb && !thumbExisted) {
          removeIfExists(paths.destThumb);
        }
        try {
          const quarantined = quarantineSource(resolvedRoot, album, filename);
          log(`Moved to ${path.relative(resolvedRoot, quarantined)}`);
        } catch (moveErr) {
          error(`Failed to quarantine ${relative}: ${moveErr.message}`);
        }
      }
    }
  }

  const title = dryRun ? "=== Summary (dry-run) ===" : "=== Summary ===";
  log(`\n${title}`);
  log(`Converted: ${summary.converted}`);
  log(`Skipped: ${summary.skipped}`);
  log(`Errors: ${summary.errors}`);
  if (summary.invalidAlbums.length > 0) {
    log(`Invalid albums: ${summary.invalidAlbums.join(", ")}`);
  }

  return summary;
}
