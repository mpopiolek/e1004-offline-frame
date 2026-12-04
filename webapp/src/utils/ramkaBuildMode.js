// Product build flags from Vite (set via .env.offline / .env.lan or build.py).

export function isRamkaOfflineBuild(raw = import.meta.env.VITE_RAMKA_OFFLINE) {
  return raw === "true";
}

export function isRamkaLanBuild(raw = import.meta.env.VITE_RAMKA_LAN) {
  return raw === "true";
}
