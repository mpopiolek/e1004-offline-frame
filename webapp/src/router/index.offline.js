import { createRouter, createWebHistory } from "vue-router";
import MainApp from "../views/MainApp.vue";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "main",
      component: MainApp,
    },
  ],
});

export default router;
