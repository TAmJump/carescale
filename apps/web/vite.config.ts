import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";

// ビルド後に service worker を生成する。公開済みファイルだけを版付きで precache する。
function serviceWorker(): Plugin {
  return {
    name: "carescale-sw",
    apply: "build",
    closeBundle() {
      const dist = path.resolve(import.meta.dirname, "dist");
      const files: string[] = [];
      const walk = (d: string) => {
        for (const f of fs.readdirSync(d)) {
          const p = path.join(d, f);
          if (fs.statSync(p).isDirectory()) walk(p);
          else files.push("/" + path.relative(dist, p).split(path.sep).join("/"));
        }
      };
      walk(dist);
      const precache = files.filter((f) => !/^\/(sw\.js|_headers|robots\.txt|CNAME|404\.html)$/.test(f));
      const hash = crypto.createHash("sha256");
      for (const f of precache) hash.update(f + fs.readFileSync(path.join(dist, f)).length);
      const version = hash.digest("hex").slice(0, 12);
      const tpl = fs.readFileSync(path.resolve(import.meta.dirname, "src/sw-template.js"), "utf8");
      fs.writeFileSync(
        path.join(dist, "sw.js"),
        tpl.replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(["/", ...precache])),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), serviceWorker()],
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "package.json"), "utf8")).version) },
  resolve: {
    alias: {
      "@carescale/core": path.resolve(import.meta.dirname, "../../packages/core/src/index.ts"),
      "@carescale/schema": path.resolve(import.meta.dirname, "../../packages/schema/src/index.ts"),
    },
  },
  build: { target: "es2020", sourcemap: false },
  server: { host: true },
});
