// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import MainAppOfflineNotice from "./MainAppOfflineNotice.vue";
import { fakeFetch } from "../test/fakeFetch.js";
import { mountApp } from "../test/mount.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("MainAppOfflineNotice", () => {
  it("explains SD-only operation and omits URL/HA/OTA UI", async () => {
    vi.stubGlobal(
      "fetch",
      fakeFetch({
        "GET /api/system-info": {
          device_name: "Kitchen frame",
          project_name: "ramka",
          version: "v1",
        },
      })
    );
    const wrapper = mountApp(MainAppOfflineNotice, { attachTo: document.body });
    expect(wrapper.text()).toContain("offline");
    expect(wrapper.text()).toContain(".epdgz");
    expect(wrapper.text()).not.toContain("OpenAI API Key");
    expect(wrapper.text()).not.toContain("ha_url");
  });
});
