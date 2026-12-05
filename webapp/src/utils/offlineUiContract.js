// Which main-app panels exist only in full (LAN / upstream) webapp builds.

export const OFFLINE_EXCLUDED_PANELS = Object.freeze([
  "album-gallery",
  "image-upload",
  "settings",
  "ota",
]);

/** @param {string | undefined} raw import.meta.env.VITE_RAMKA_OFFLINE */
export function showsOnlinePanels(raw = import.meta.env.VITE_RAMKA_OFFLINE) {
  return raw !== "true";
}
