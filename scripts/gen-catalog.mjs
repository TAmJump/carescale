// 指示書の「06 収録コンテンツ台帳」から T001〜T100 の下書きJSONと台帳CSVを生成する（初回のみ使用）
import fs from "node:fs";
const html = fs.readFileSync(process.argv[2], "utf8");
const sec = html.slice(html.indexOf('id="catalog"'), html.indexOf('id="camera"'));
const rows = [...sec.matchAll(/<tr><td>(T\d{3})<\/td>(.*?)<\/tr>/g)].map((m) => [m[1], ...[...m[2].matchAll(/<td>(.*?)<\/td>/g)].map((x) => x[1])]);
const catMap = { "皮膚・創傷": "skin", "排泄・消化器": "excretion", "呼吸・循環": "circulation", "意識・神経": "neuro", "検査・医療処置": "lab", "身体機能・リハビリ": "rehab", "救急・急変": "emergency", "栄養・嚥下・疼痛": "nutrition", "認知症・精神・小児等": "special" };
const roleMap = { A: "care", N: "nurse", E: "ems" };
const csv = ["id,category,title,type,roles,note,sourceCandidates,status,rights,clinicalReview"];
fs.mkdirSync("content/tools", { recursive: true });
for (const [id, cat, title, type, roles, note, src] of rows) {
  const tool = {
    id, slug: id.toLowerCase(), category: catMap[cat], type, status: "draft",
    title: { ja: title }, summary: { ja: note }, roles: [...roles].map((r) => roleMap[r]),
    aliases: [], contentVersion: "0.1-draft", fields: [], formula: { kind: "none", validated: false },
    assets: [], referenceIds: [], sourceCandidates: src,
    rights: { status: "pending", approvalId: null },
    clinicalReview: { status: "pending", reviewedAt: null, reviewerId: null },
    permissions: { cameraLocal: type === "VISUAL", aiReference: false, aiClinicalImage: false },
    testCases: [],
  };
  fs.writeFileSync(`content/tools/${id}.json`, JSON.stringify(tool, null, 2) + "\n");
  csv.push([id, cat, title, type, roles, note, src, "draft", "pending", "pending"].map((x) => `"${x.replace(/"/g, '""')}"`).join(","));
}
fs.writeFileSync("docs/catalog.csv", "\ufeff" + csv.join("\n") + "\n");
console.log(rows.length, "tools");
