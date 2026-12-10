import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { readFileSync } from "node:fs";

export default defineConfig({
  base: "/ciao-pizza/",
  plugins: [
    {
      name: "forno-theme-before-paint",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          const bootstrap = readFileSync(new URL("./public/theme-init.js", import.meta.url), "utf8");
          return html.replace("<!-- forno-theme-bootstrap -->", `<script>${bootstrap}</script>`);
        },
      },
    },
    react(),
    VitePWA({
      registerType: "prompt",
      includeAssets: [
        "favicon-brand-v2-32.png",
        "favicon-brand-v2-64.png",
        "apple-touch-icon-brand-v2.png",
        "fonts/*-OFL.txt",
      ],
      manifest: {
        id: "/ciao-pizza/",
        name: "FORNO. by Marcel",
        short_name: "FORNO.",
        description: "Dein privater Offline-Pizzarechner.",
        lang: "de",
        start_url: "/ciao-pizza/",
        scope: "/ciao-pizza/",
        display: "standalone",
        background_color: "#F6F5F0",
        theme_color: "#F6F5F0",
        icons: [
          {
            src: "icons/forno-brand-v2-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/forno-brand-v2-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "icons/forno-brand-v2-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,jpg,woff2,ttf,webp}"],
        navigateFallback: "/ciao-pizza/index.html",
        navigateFallbackAllowlist: [/^\/ciao-pizza\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    restoreMocks: true,
  },
});
