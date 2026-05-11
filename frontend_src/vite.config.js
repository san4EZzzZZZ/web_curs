import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/frontend/",
  plugins: [react()],
  build: {
    outDir: "../app/frontend",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: "assets/app.js",
        chunkFileNames: "assets/[name].js",
        assetFileNames: (assetInfo) => {
          if (assetInfo.name && assetInfo.name.endsWith(".css")) {
            return "assets/app.css";
          }
          return "assets/[name][extname]";
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/auth": "http://127.0.0.1:8000",
      "/tasks": "http://127.0.0.1:8000",
      "/boards": "http://127.0.0.1:8000",
      "/departments": "http://127.0.0.1:8000",
      "/employees": "http://127.0.0.1:8000",
      "/projects": "http://127.0.0.1:8000",
      "/task-meta": "http://127.0.0.1:8000",
    },
  },
});
