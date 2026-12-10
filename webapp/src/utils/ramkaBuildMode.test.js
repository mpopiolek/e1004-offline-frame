import { describe, expect, it } from "vitest";

import {
  isLanProductBuild,
  isOfflineProductBuild,
  isRamkaLanBuild,
  isRamkaOfflineBuild,
} from "./ramkaBuildMode.js";

describe("ramka product build flags", () => {
  it("is offline only when the env value is the string true", () => {
    expect(isRamkaOfflineBuild(undefined)).toBe(false);
    expect(isRamkaOfflineBuild("")).toBe(false);
    expect(isRamkaOfflineBuild("false")).toBe(false);
    expect(isRamkaOfflineBuild("true")).toBe(true);
  });

  it("is LAN only when the env value is the string true", () => {
    expect(isRamkaLanBuild(undefined)).toBe(false);
    expect(isRamkaLanBuild("true")).toBe(true);
  });

  it("matches import.meta.env in the default unit-test run (flags usually unset)", () => {
    const rawOffline = import.meta.env.VITE_RAMKA_OFFLINE;
    const rawLan = import.meta.env.VITE_RAMKA_LAN;
    if (rawOffline !== undefined) {
      expect(typeof rawOffline).toBe("string");
    }
    if (rawLan !== undefined) {
      expect(typeof rawLan).toBe("string");
    }
    expect(isRamkaOfflineBuild(rawOffline)).toBe(rawOffline === "true");
    expect(isRamkaLanBuild(rawLan)).toBe(rawLan === "true");
  });

  it("treats Vite mode offline or VITE_RAMKA_OFFLINE=true as the product slim build", () => {
    expect(isOfflineProductBuild("production", undefined)).toBe(false);
    expect(isOfflineProductBuild("production", "false")).toBe(false);
    expect(isOfflineProductBuild("production", "true")).toBe(true);
    expect(isOfflineProductBuild("offline", undefined)).toBe(true);
    expect(isOfflineProductBuild("offline", "false")).toBe(true);
  });

  it("treats Vite mode lan or VITE_RAMKA_LAN=true as the LAN product, unless offline wins", () => {
    expect(isLanProductBuild("production", undefined, undefined)).toBe(false);
    expect(isLanProductBuild("production", "false", undefined)).toBe(false);
    expect(isLanProductBuild("production", "true", undefined)).toBe(true);
    expect(isLanProductBuild("lan", undefined, undefined)).toBe(true);
    expect(isLanProductBuild("lan", "false", "false")).toBe(true);
    expect(isLanProductBuild("lan", "true", "true")).toBe(false);
    expect(isLanProductBuild("offline", "true", undefined)).toBe(false);
    expect(isLanProductBuild("production", "true", "true")).toBe(false);
  });
});
