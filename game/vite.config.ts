import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// /api is proxied to the Express server in `vite dev`; set API_PROXY_TARGET to point elsewhere.
const target = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
  .API_PROXY_TARGET;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: target ?? "http://localhost:5000", changeOrigin: true },
      "/ws": { target: (target ?? "http://localhost:5000").replace(/^http/, "ws"), ws: true },
    },
  },
  build: {
    chunkSizeWarningLimit: 1800,
  },
});
