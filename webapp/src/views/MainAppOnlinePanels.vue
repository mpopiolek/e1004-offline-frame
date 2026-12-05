<script setup>
import AlbumGallery from "../components/AlbumGallery.vue";
import ImageUpload from "../components/ImageUpload.vue";
import SettingsPanel from "../components/SettingsPanel.vue";
import OtaUpdate from "../components/OtaUpdate.vue";
import { useAppStore } from "../stores";

const appStore = useAppStore();
</script>

<template>
  <v-alert
    v-if="
      appStore.systemInfo.has_sdcard &&
      !appStore.systemInfo.sdcard_inserted &&
      !appStore.systemInfo.has_flash_storage
    "
    type="info"
    variant="tonal"
    class="mb-6"
    title="SD Card Not Detected"
    text="This device supports an SD card. To upload images and create multiple albums, please insert one and restart the device."
  />

  <AlbumGallery
    v-if="appStore.systemInfo.sdcard_inserted || appStore.systemInfo.has_flash_storage"
  />

  <ImageUpload class="mt-6" />

  <SettingsPanel class="mt-6" />

  <OtaUpdate class="mt-6" />
</template>
