// Web 用に生成した公開マニフェストと素材を、ネイティブアプリに同梱する（オフラインで使えるように）
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const src = path.join(root, "apps/web/public");
const man = JSON.parse(fs.readFileSync(path.join(src, "content/manifest.json"), "utf8"));
const outDir = path.join(root, "apps/mobile/src/content");
const assetDir = path.join(root, "apps/mobile/assets/content");
fs.rmSync(assetDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(assetDir, { recursive: true });
const lines = [];
const seen = new Set();
// 対象選択の画像（年齢・体格・肌色）は各ツールの assets に無いので、v4 の UI 素材を一式同梱する
const uiPaths = fs.readdirSync(path.join(src, "img/v4")).filter((f) => /^(age_|body_|skin_tone_|home_|nav_|quick_)/.test(f)).map((f) => ({ publicPath: "/img/v4/" + f }));
for (const a of [...man.tools.flatMap((t) => t.assets), ...uiPaths]) {
  if (!a.publicPath || seen.has(a.publicPath)) continue;
  seen.add(a.publicPath);
  const rel = a.publicPath.replace(/^\//, "");
  fs.mkdirSync(path.dirname(path.join(assetDir, rel)), { recursive: true });
  fs.copyFileSync(path.join(src, rel), path.join(assetDir, rel));
  lines.push(`  ${JSON.stringify(a.publicPath)}: require("../../assets/content/${rel}"),`);
}
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(man));
fs.writeFileSync(path.join(outDir, "assets.ts"), `// 自動生成（scripts/sync-mobile-content.mjs）\nexport const ASSETS: Record<string, number> = {\n${lines.join("\n")}\n};\n`);
console.log(`✓ mobile content: ${man.mode}, ${man.tools.length} tools, ${lines.length} assets`);
