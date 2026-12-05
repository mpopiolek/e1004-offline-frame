<script setup>
import { onMounted } from "vue";
import { useAppStore } from "../stores/app.js";
import MainAppOfflineNotice from "./MainAppOfflineNotice.vue";

const appStore = useAppStore();

onMounted(async () => {
  await appStore.loadSystemInfo();
});
</script>

<template>
  <v-app>
    <v-main class="bg-grey-lighten-4">
      <v-container class="py-6" style="max-width: 1200px">
        <MainAppOfflineNotice />
      </v-container>
    </v-main>

    <v-footer app class="text-center d-flex justify-center">
      <span class="text-body-2 text-grey">
        {{ appStore.systemInfo.project_name }} {{ appStore.systemInfo.version }}
      </span>
    </v-footer>
  </v-app>
</template>
