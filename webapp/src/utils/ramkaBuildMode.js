// Product build flags from Vite (set via .env.offline / .env.lan or build.py).

export function isRamkaOfflineBuild(raw = import.meta.env?.VITE_RAMKA_OFFLINE) {
  return raw === "true";
}

export function isRamkaLanBuild(raw = import.meta.env?.VITE_RAMKA_LAN) {
  return raw === "true";
}

/** Vite --mode offline, or VITE_RAMKA_OFFLINE=true on a default `vite build`. */
export function isOfflineProductBuild(mode, envRaw = process.env.VITE_RAMKA_OFFLINE) {
  return mode === "offline" || isRamkaOfflineBuild(envRaw);
}
