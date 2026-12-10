import { createRouter, createWebHistory } from "vue-router";
import MainApp from "../views/MainApp.vue";
import ProvisionPage from "../views/ProvisionPage.vue";

// LAN product: the frame's panel and Wi-Fi setup. The marketing / flash
// landing page stays in the upstream bundle only.
export const lanRouteRecords = [
  {
    path: "/",
    name: "main",
    component: MainApp,
  },
  {
    path: "/provision",
    name: "provision",
    component: ProvisionPage,
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes: lanRouteRecords,
});

export default router;
