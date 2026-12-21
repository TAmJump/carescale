// 公開マニフェストの生成（公開ゲート）
//   production: status=published かつ 権利承認 かつ 医療監修承認 かつ（計算系は）validated=true かつ ゴールデンケース全件一致
//   demo:       上記に加え、status=demo の架空データを含める（ステージング・動作確認用）
// draft は どちらのモードでも出力しない（検索・オフライン一覧にも出ない）。
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Tool, Reference, PaperModel, canDisplay } from "../packages/schema/src/index.ts";
import { runTestCases } from "../packages/core/src/index.ts";

const mode = process.env.CONTENT_MODE === "production" ? "production" : "demo";
const root = path.resolve(import.meta.dirname, "..");
const readDir = (d: string) =>
  fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith(".json")).map((f) => ({ f: path.join(d, f), raw: JSON.parse(fs.readFileSync(path.join(d, f), "utf8")) })) : [];

const errors: string[] = [];
const included: Tool[] = [];
const excluded: string[] = [];
const files = [...readDir(path.join(root, "content/tools")), ];
const ids = new Set<string>();

for (const { f, raw } of files) {
  const p = Tool.safeParse(raw);
  if (!p.success) { errors.push(`${path.basename(f)}: ${p.error.issues.map((i) => i.path.join(".") + " " + i.message).join("; ")}`); continue; }
  const t = p.data;
  if (ids.has(t.id)) errors.push(`duplicate id ${t.id}`);
  ids.add(t.id);
  const scored = t.type === "CHOICE" || t.type === "CALC";
  const publishable =
    t.status === "published" && canDisplay(t) && t.rights.status !== "pending" && t.rights.status !== "denied" &&
    (!scored || t.formula.validated) && t.assets.every((a) => a.approvalId && a.clinicalReviewed);
  const ok = publishable || (mode === "demo" && (t.status === "demo" || t.status === "review"));
  if (!ok) { excluded.push(`${t.id}(${t.status})`); continue; }
  if (scored && t.testCases.length === 0) errors.push(`${t.id}: 判定系ツールにゴールデンケースがありません`);
  const fails = runTestCases(t);
  errors.push(...fails);
  for (const a of t.assets) if (a.publicPath && !fs.existsSync(path.join(root, "apps/web/public", a.publicPath))) errors.push(`${t.id}: asset missing ${a.publicPath}`);
  // v4.0：旧 v2 画像は臨床画面に使わない／ギャラリーと早見表の画像はツールの assets にあること
  for (const a of t.assets) if (a.publicPath?.startsWith("/img/draft/")) errors.push(`${t.id}: 旧v2画像は使用不可 ${a.publicPath}`);
  const assetIds = new Set(t.assets.map((a) => a.id));
  for (const g of t.gallery) for (const id of g.assetIds) if (!assetIds.has(id)) errors.push(`${t.id}: gallery asset ${id} がありません`);
  for (const p of t.quickView?.panels ?? []) if (p.assetId && !assetIds.has(p.assetId)) errors.push(`${t.id}: quickView asset ${p.assetId} がありません`);
  for (const a of t.assets) if (a.kind === "image" && !a.caption) errors.push(`${t.id}: ${a.id} に画像直下のラベルがありません`);
  included.push(t);
}

const papers = PaperModel.array().parse(JSON.parse(fs.readFileSync(path.join(root, "content/papers/papers.json"), "utf8")));
for (const p of papers) {
  if (p.cutType === "uncut" && p.marginLeftMm !== null && p.pitchXMm !== null) {
    const right = p.sheetWidthMm - (p.marginLeftMm + (p.cols - 1) * p.pitchXMm + p.cardWidthMm);
    const bottom = p.sheetHeightMm - (p.marginTopMm! + (p.rows - 1) * p.pitchYMm! + p.cardHeightMm);
    if (right < 3 || bottom < 3) errors.push(`paper ${p.id}: カードが用紙からはみ出します`);
  }
}
const references = Reference.array().parse(JSON.parse(fs.readFileSync(path.join(root, "content/references/references.json"), "utf8")));
if (errors.length) { console.error("✗ content gate failed:\n  " + errors.join("\n  ")); process.exit(1); }

included.sort((a, b) => a.id.localeCompare(b.id));
const body = JSON.stringify({ tools: included, references });
const hash = crypto.createHash("sha256").update(body).digest("hex").slice(0, 12);
const now = new Date();
const manifest = {
  mode, contentVersion: `${now.toISOString().slice(0, 10)}-${hash}`, builtAt: now.toISOString(),
  expiresAt: new Date(now.getTime() + 1000 * 60 * 60 * 24 * 180).toISOString(), // オフライン利用の期限（180日）
  hash, tools: included, references, papers,
};
const out = path.join(root, "apps/web/public/content");
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest));
console.log(`✓ content (${mode}): ${included.length} tools included, ${excluded.length} withheld`);
