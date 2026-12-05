<script setup>
import { computed } from "vue";
import { useAppStore } from "../stores/app.js";

const appStore = useAppStore();

const title = computed(
  () => appStore.systemInfo.device_name?.trim() || appStore.systemInfo.project_name || "Photo frame"
);
</script>

<template>
  <v-card variant="outlined" class="pa-6">
    <v-card-title class="text-h6 px-0">{{ title }}</v-card-title>
    <v-card-text class="px-0 text-body-1">
      This build runs in <strong>offline</strong> mode. Photos come from <code>.epdgz</code> files
      on the SD card; prepare them on a PC with <code>photoframe-process</code> (see project
      README). Use the physical buttons on the frame to refresh, show the next image, or clear the
      display.
    </v-card-text>
    <v-card-text class="px-0 text-body-2 text-medium-emphasis">
      Wi‑Fi setup, URL rotation, Home Assistant, AI image generation, and over‑the‑air updates are
      not included in this firmware build.
    </v-card-text>
  </v-card>
</template>
