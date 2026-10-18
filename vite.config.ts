import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  base: "/carteado-da-probabilidade/",
  build: {
    rollupOptions: {
      input: {
        simulador: resolve(__dirname, "simulador.html"),
      },
    },
  },
});