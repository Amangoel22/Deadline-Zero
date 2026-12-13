import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
  server: { host: "localhost", proxy: { "/api": "http://127.0.0.1:4000" } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/")) {
            if (id.includes("/motion") || id.includes("/framer-motion/"))
              return "animation";
            if (id.includes("/@base-ui/")) return "controls";
            if (
              /\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(
                id,
              )
            )
              return "react";
          }
        },
      },
    },
  },
});
