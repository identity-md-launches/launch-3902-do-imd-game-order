import { cpSync, createReadStream, existsSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// levels/ and cover.webp live at the repository root. This serves them in development and copies
// them next to index.html in the export, so one folder stays the only source of levels.
function rootFiles(): Plugin {
  let out = "dist";
  return {
    name: "kindlemoor-root-files",
    configResolved(config) { out = resolve(config.root, config.build.outDir); },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? "").split("?")[0];
        if (!/^\/(levels\/[a-z0-9-]+\.json|cover\.webp)$/.test(path) || !existsSync(`.${path}`)) return next();
        res.setHeader("Content-Type", path.endsWith(".json") ? "application/json" : "image/webp");
        createReadStream(`.${path}`).pipe(res);
      });
    },
    closeBundle() {
      cpSync("levels", resolve(out, "levels"), { recursive: true });
      if (existsSync("cover.webp")) cpSync("cover.webp", resolve(out, "cover.webp"));
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), rootFiles()],
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});
