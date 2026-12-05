import { describe, expect, it } from "vitest";

import { OFFLINE_EXCLUDED_PANELS, showsOnlinePanels } from "./offlineUiContract.js";

describe("offline webapp UI contract", () => {
  it("excludes network-facing panels from offline product builds", () => {
    expect(OFFLINE_EXCLUDED_PANELS).toEqual(
      expect.arrayContaining(["settings", "ota", "image-upload"])
    );
    expect(showsOnlinePanels("true")).toBe(false);
    expect(showsOnlinePanels("false")).toBe(true);
    expect(showsOnlinePanels(undefined)).toBe(true);
  });
});
