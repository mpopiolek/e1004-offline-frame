// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { lanRouteRecords } from "./index.lan.js";

describe("LAN router", () => {
  it("serves the panel and Wi-Fi setup, not the flash landing page", () => {
    expect(lanRouteRecords.map((route) => route.path)).toEqual(["/", "/provision"]);
    expect(lanRouteRecords.map((route) => route.name)).toEqual(["main", "provision"]);
  });
});
