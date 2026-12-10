// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import MainAppLanPanels from "./MainAppLanPanels.vue";
import { useAppStore } from "../stores";
import { mountApp } from "../test/mount.js";

const stubs = {
  AlbumGallery: { template: "<div class='album-gallery' />" },
  ImageUpload: { template: "<div class='image-upload' />" },
  SettingsPanel: { template: "<div class='settings-panel' />" },
  OtaUpdate: { template: "<div class='ota-update' />" },
};

function mountWith(info) {
  const pinia = createPinia();
  setActivePinia(pinia);
  Object.assign(useAppStore().systemInfo, info);
  return mountApp(MainAppLanPanels, { pinia, global: { stubs } });
}

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("MainApp LAN panels", () => {
  it("shows the gallery, upload, and settings, and does not mount OTA", () => {
    const wrapper = mountWith({
      sdcard_inserted: true,
      has_sdcard: true,
      has_flash_storage: false,
    });
    expect(wrapper.find(".album-gallery").exists()).toBe(true);
    expect(wrapper.find(".image-upload").exists()).toBe(true);
    expect(wrapper.find(".settings-panel").exists()).toBe(true);
    expect(wrapper.find(".ota-update").exists()).toBe(false);
    expect(wrapper.text()).not.toContain("Firmware Update");
  });

  it("asks for an SD card when the slot is empty and there is no internal storage", () => {
    const wrapper = mountWith({
      sdcard_inserted: false,
      has_sdcard: true,
      has_flash_storage: false,
    });
    expect(wrapper.text()).toContain("SD Card Not Detected");
    expect(wrapper.find(".album-gallery").exists()).toBe(false);
    expect(wrapper.find(".image-upload").exists()).toBe(true);
    expect(wrapper.find(".settings-panel").exists()).toBe(true);
  });
});
