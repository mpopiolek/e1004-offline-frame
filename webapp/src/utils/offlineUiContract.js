// Offline drops the whole network shell. LAN keeps the local shell and drops
// only the cloud panels. Upstream keeps both.

export const OFFLINE_EXCLUDED_PANELS = Object.freeze([
  "album-gallery",
  "image-upload",
  "settings",
  "ota",
]);

/** Local panels a LAN product build shows (gallery, upload, settings). */
export const LAN_LOCAL_PANELS = Object.freeze(["album-gallery", "image-upload", "settings"]);

/** Cloud panels hidden in a LAN product build, same cut as offline. */
export const LAN_HIDDEN_PANELS = Object.freeze(["url", "home-assistant", "ai", "ota"]);

/** @param {string | undefined} raw import.meta.env.VITE_RAMKA_OFFLINE */
export function showsOnlinePanels(raw = import.meta.env?.VITE_RAMKA_OFFLINE) {
  return raw !== "true";
}

/**
 * LAN product: local gallery and settings, no cloud panels.
 * Offline wins if both flags are set.
 * @param {string | undefined} lanRaw import.meta.env.VITE_RAMKA_LAN
 * @param {string | undefined} offlineRaw import.meta.env.VITE_RAMKA_OFFLINE
 */
export function showsLanPanels(
  lanRaw = import.meta.env?.VITE_RAMKA_LAN,
  offlineRaw = import.meta.env?.VITE_RAMKA_OFFLINE
) {
  return lanRaw === "true" && offlineRaw !== "true";
}

/**
 * URL, Home Assistant, AI, and network OTA. Upstream only.
 * @param {string | undefined} offlineRaw
 * @param {string | undefined} lanRaw
 */
export function showsCloudPanels(
  offlineRaw = import.meta.env?.VITE_RAMKA_OFFLINE,
  lanRaw = import.meta.env?.VITE_RAMKA_LAN
) {
  return showsOnlinePanels(offlineRaw) && !showsLanPanels(lanRaw, offlineRaw);
}
