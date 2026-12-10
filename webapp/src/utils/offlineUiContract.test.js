import { describe, expect, it } from "vitest";

import {
  LAN_HIDDEN_PANELS,
  LAN_LOCAL_PANELS,
  OFFLINE_EXCLUDED_PANELS,
  showsCloudPanels,
  showsLanPanels,
  showsOnlinePanels,
} from "./offlineUiContract.js";

describe("offline webapp UI contract", () => {
  it("excludes network-facing panels from offline product builds", () => {
    expect(OFFLINE_EXCLUDED_PANELS).toEqual(
      expect.arrayContaining(["settings", "ota", "image-upload"])
    );
    expect(showsOnlinePanels("true")).toBe(false);
    expect(showsOnlinePanels("false")).toBe(true);
    expect(showsOnlinePanels(undefined)).toBe(true);
  });

  it("shows local panels in a LAN build and hides URL, HA, AI, and OTA", () => {
    expect(LAN_LOCAL_PANELS).toEqual(["album-gallery", "image-upload", "settings"]);
    expect(LAN_HIDDEN_PANELS).toEqual(["url", "home-assistant", "ai", "ota"]);
    for (const panel of LAN_HIDDEN_PANELS) {
      expect(LAN_LOCAL_PANELS).not.toContain(panel);
    }

    expect(showsLanPanels("true", undefined)).toBe(true);
    expect(showsLanPanels("true", "false")).toBe(true);
    expect(showsLanPanels(undefined, undefined)).toBe(false);
    expect(showsLanPanels("true", "true")).toBe(false);

    expect(showsCloudPanels(undefined, undefined)).toBe(true);
    expect(showsCloudPanels("false", "false")).toBe(true);
    expect(showsCloudPanels(undefined, "true")).toBe(false);
    expect(showsCloudPanels("true", undefined)).toBe(false);
    expect(showsCloudPanels("true", "true")).toBe(false);
  });
});
