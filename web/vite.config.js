/* eslint-disable import/no-extraneous-dependencies */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import pkg from "./package.json";

export default defineConfig(({ mode }) => ({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    outDir: "build",
    assetsDir: "static/media",
    sourcemap: true,
    rollupOptions: {
      output: {
        // Custom fork: any-Lucide-icon picker loads each icon on demand; keep those ~1,700 tiny chunks in
        // their own folder so the service worker doesn't precache them (see globIgnores below)
        chunkFileNames: (chunk) =>
          chunk.facadeModuleId?.includes("lucide-react/dist/esm/icons/") ? "static/media/lucide/[name]-[hash].js" : "static/media/[name]-[hash].js",
      },
    },
  },
  server: {
    port: 3000,
  },
  plugins: [
    react(),
    {
      name: "version-json",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "static/version.json", source: JSON.stringify({ version: pkg.version }) });
      },
    },
    VitePWA({
      registerType: "autoUpdate",
      // see registerSW.js imported by index.jsx
      injectRegister: null,
      strategies: "injectManifest",
      devOptions: {
        enabled: true,
        /* when using generateSW the PWA plugin will switch to classic */
        type: "module",
        navigateFallback: "index.html",
      },
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,json}"],
        // static/version.json: what tapping the version checks against (app/appUpdate.js), never precached
        globIgnores: ["config.js", "static/version.json", "static/media/lucide/**"],
        manifestTransforms: [
          (entries) => ({
            manifest: entries.map((entry) =>
              // this matches the build step in the Makefile.
              // since ntfy needs the ability to serve another page on /index.html,
              // it's renamed and served from server.go as app.html as well.
              entry.url === "index.html"
                ? {
                    ...entry,
                    url: "app.html",
                  }
                : entry,
            ),
          }),
        ],
      },
      // The actual prod manifest is served from the go server, see server.go handleWebManifest.
      manifest: mode === "development" && {
        theme_color: "#ffffff",
        icons: [
          {
            src: "/static/images/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
    }),
  ],
}));
