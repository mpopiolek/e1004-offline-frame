import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import vuetify from "vite-plugin-vuetify";
import { resolve } from "path";
import { gzipSync } from "node:zlib";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { isLanProductBuild, isOfflineProductBuild } from "./src/utils/ramkaBuildMode.js";

// The firmware embeds only the .gz files (main/CMakeLists.txt EMBED_FILES)
// and serves the stored bytes verbatim with Content-Encoding: gzip
// (http_server.c, wifi_provisioning.c) -- raw, the assets would waste
// ~800 KB of the 3.5 MB app partition. The originals stay in the output so
// `npm run preview` still serves the app.
function gzipOutput(outDir, mode) {
  return {
    name: "gzip-output",
    apply: "build",
    closeBundle() {
      for (const dir of [outDir, resolve(outDir, "assets")]) {
        for (const name of readdirSync(dir)) {
          if (!/\.(html|js|css|svg)$/.test(name)) continue;
          const path = resolve(dir, name);
          writeFileSync(`${path}.gz`, gzipSync(readFileSync(path), { level: 9 }));
        }
      }
      checkEmbeddedFiles(outDir, mode);
      if (isLanProductBuild(mode)) assertLanBundle(outDir);
    },
  };
}

const WEBAPP_EMBED_OFFLINE = [
  "index.html.gz",
  "icon.svg.gz",
  "assets/index.css.gz",
  "assets/index.js.gz",
];

// Gallery, upload, and local settings. Fuller than the offline shell, and the
// LAN index.js is smaller than production (no landing page, no OTA card).
const WEBAPP_EMBED_LAN = [
  ...WEBAPP_EMBED_OFFLINE,
  "assets/index2.js.gz",
  "assets/exif-reader.js.gz",
  "assets/browser.js.gz",
  "assets/__vite-browser-external.js.gz",
];

const WEBAPP_EMBED_FULL = [...WEBAPP_EMBED_LAN];

// The firmware embeds and serves the build output by name, so a chunk that
// appears, disappears or is renamed (a dependency's module renamed, say)
// breaks the firmware build or leaves the UI requesting a file the frame
// doesn't have. Fail here, naming the difference, instead.
function embedListFor(mode) {
  if (isOfflineProductBuild(mode)) return WEBAPP_EMBED_OFFLINE;
  if (isLanProductBuild(mode)) return WEBAPP_EMBED_LAN;
  return WEBAPP_EMBED_FULL;
}

function checkEmbeddedFiles(outDir, mode) {
  const embedded = embedListFor(mode);
  const built = [
    ...readdirSync(outDir).filter((n) => n.endsWith(".gz")),
    ...readdirSync(resolve(outDir, "assets"))
      .filter((n) => n.endsWith(".gz"))
      .map((n) => `assets/${n}`),
  ];
  const missing = embedded.filter((n) => !built.includes(n));
  const extra = built.filter((n) => !embedded.includes(n));
  if (missing.length || extra.length) {
    throw new Error(
      "The build output no longer matches the files the firmware embeds " +
        "(main/CMakeLists.txt EMBED_FILES, and their routes in http_server.c): " +
        `missing ${JSON.stringify(missing)}, not embedded ${JSON.stringify(extra)}`
    );
  }
}

// The LAN bundle must sit between the offline shell and the full upstream UI:
// local gallery text is present, the flash landing page and the OTA card are not.
function assertLanBundle(outDir) {
  const jsPath = resolve(outDir, "assets/index.js");
  const js = readFileSync(jsPath, "utf8");
  const gzipBytes = statSync(`${jsPath}.gz`).size;
  const required = ["Albums & Gallery", "Upload Image"];
  const forbidden = ["Firmware Update (OTA)", "Dither against the panel's actual color response"];
  const missing = required.filter((text) => !js.includes(text));
  const present = forbidden.filter((text) => js.includes(text));
  if (missing.length || present.length) {
    throw new Error(
      "LAN bundle does not match the local-panel contract: " +
        `missing ${JSON.stringify(missing)}, still present ${JSON.stringify(present)} ` +
        `(index.js.gz ${gzipBytes} bytes)`
    );
  }
}

// The frame the dev server proxies /api to: FRAME_HOST=192.168.0.125 (or
// host:port, or a full URL) for a real frame, the e2e mock frame for tests.
function frameTarget() {
  const host = process.env.FRAME_HOST || "192.168.0.140";
  return /^https?:\/\//.test(host) ? host : `http://${host}`;
}

// The frame refuses a write whose Origin names another site (http_server.c,
// refuse_foreign_request), and from the dev server every write carries the
// dev server's own origin. Present the frame's own origin instead, as the UI
// it serves itself would.
function frameProxy(target) {
  return {
    target,
    changeOrigin: true,
    configure(proxy) {
      proxy.on("proxyReq", (proxyReq) => {
        if (proxyReq.getHeader("origin")) proxyReq.setHeader("origin", new URL(target).origin);
      });
    },
  };
}

const target = frameTarget();

function lanProductResolves(mode) {
  if (!isLanProductBuild(mode)) return null;
  const panels = resolve(__dirname, "src/views/MainAppLanPanels.vue");
  const router = resolve(__dirname, "src/router/index.lan.js");
  return {
    name: "ramka-lan-product-resolves",
    enforce: "pre",
    resolveId(source) {
      if (
        source === "./MainAppOnlinePanels.vue" ||
        source.endsWith("views/MainAppOnlinePanels.vue")
      ) {
        return panels;
      }
      if (
        source === "./router" ||
        source === "./router/index.js" ||
        source.endsWith("router/index.js")
      ) {
        return router;
      }
      return null;
    },
  };
}

function offlineProductResolves(mode) {
  if (!isOfflineProductBuild(mode)) return null;
  const shell = resolve(__dirname, "src/views/MainAppOfflineShell.vue");
  const router = resolve(__dirname, "src/router/index.offline.js");
  return {
    name: "ramka-offline-product-resolves",
    enforce: "pre",
    resolveId(source) {
      if (source === "../views/MainApp.vue" || source.endsWith("views/MainApp.vue")) {
        return shell;
      }
      if (
        source === "./router" ||
        source === "./router/index.js" ||
        source.endsWith("router/index.js")
      ) {
        return router;
      }
      return null;
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [
    offlineProductResolves(mode),
    lanProductResolves(mode),
    vue(),
    vuetify({
      autoImport: true,
      styles: { configFile: "src/styles/settings.scss" },
    }),
    gzipOutput(resolve(__dirname, "../main/webapp"), mode),
  ],
  build: {
    outDir: resolve(__dirname, "../main/webapp"),
    emptyOutDir: true,
    rollupOptions: {
      external: ["/measurement_sample.jpg"],
      output: {
        entryFileNames: "assets/[name].js",
        // Named after the library, not the module that imports it, which
        // the firmware would otherwise have to follow (EMBED_FILES)
        chunkFileNames: (chunk) =>
          chunk.moduleIds.some((id) => id.includes("/node_modules/exifreader/"))
            ? "assets/exif-reader.js"
            : "assets/[name].js",
        assetFileNames: "assets/[name].[ext]",
      },
    },
  },
  server: {
    proxy: {
      "/api": frameProxy(target),
      // The WiFi setup form posts here (ProvisionPage, wifi_provisioning.c)
      "/save": frameProxy(target),
    },
    fs: {
      allow: [resolve(__dirname, "..")],
    },
  },
}));
