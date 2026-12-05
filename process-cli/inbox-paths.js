import fs from "fs";
import path from "path";

export const ALBUM_NAME_MAX_LEN = 127;

/** Mirrors firmware `album_name_is_valid` (main/album_name.c). */
export function isValidAlbumDirName(name) {
  if (!name || name.length === 0 || name.startsWith(".")) {
    return false;
  }
  if (Buffer.byteLength(name, "utf8") > ALBUM_NAME_MAX_LEN) {
    return false;
  }
  if (/[/\\]/.test(name)) {
    return false;
  }
  if (name.includes("..")) {
    return false;
  }
  return true;
}

export function outputExtensionForFormat(format) {
  if (format === "bmp") return ".bmp";
  if (format === "png") return ".png";
  return ".epdgz";
}

/**
 * @param {string} root Workspace root (contains `inbox/` and `images/`)
 * @param {string} inboxRelativeFile Path under inbox, e.g. `Default/photo.jpg`
 */
export function resolveInboxPaths(root, inboxRelativeFile, format = "epdgz") {
  const normalized = inboxRelativeFile.replace(/\\/g, "/");
  const parts = normalized.split("/").filter(Boolean);
  if (parts.length < 2) {
    throw new Error(
      `inbox path must be <album>/<file>, got: ${inboxRelativeFile}`,
    );
  }
  const album = parts[0];
  const filename = parts[parts.length - 1];
  const baseName = path.basename(filename, path.extname(filename));
  const ext = outputExtensionForFormat(format);
  const source = path.join(root, "inbox", ...parts);
  const destDir = path.join(root, "images", album);
  return {
    source,
    album,
    destEpdgz: path.join(destDir, `${baseName}${ext}`),
    destThumb: path.join(destDir, `${baseName}.jpg`),
  };
}

/**
 * Skip conversion when outputs exist and are at least as new as the source.
 */
export function shouldSkipConversion(
  sourcePath,
  destEpdgzPath,
  destThumbPath,
  { requireThumb = true } = {},
) {
  if (!fs.existsSync(sourcePath) || !fs.existsSync(destEpdgzPath)) {
    return false;
  }
  const sourceMtime = fs.statSync(sourcePath).mtimeMs;
  const epdgzMtime = fs.statSync(destEpdgzPath).mtimeMs;
  if (epdgzMtime < sourceMtime) {
    return false;
  }
  if (!requireThumb) {
    return true;
  }
  if (!destThumbPath || !fs.existsSync(destThumbPath)) {
    return false;
  }
  const thumbMtime = fs.statSync(destThumbPath).mtimeMs;
  return thumbMtime >= sourceMtime;
}
