// CARE SCALE 判定エンジン（DOM非依存・Web/ネイティブ共用）
// 方針：未入力は結果を出さない／測定不能・適用不可は0に変換しない／許可した計算方式のみ。
import type { Tool, Field, Formula, Band } from "@carescale/schema";

export const UNKNOWN = "__unknown" as const; // 測定不能
export const NA = "__na" as const; // 適用不可
export type Value = string | number | boolean | typeof UNKNOWN | typeof NA;
export type Values = Record<string, Value | undefined>;

export type ResultStatus = "ok" | "incomplete" | "not_assessable" | "invalid";
export interface Result {
  status: ResultStatus;
  score?: number;
  value?: number;
  unit?: string;
  label?: string;
  note?: string;
  level?: "info" | "caution" | "alert";
  missing: string[]; // 未入力の必須項目
  unassessable: string[]; // 測定不能・適用不可の項目
  errors: string[];
  extras?: { label: string; value: string }[]; // 補足の計算結果（例：BMI の標準体重・普通体重の範囲）
}

const empty = (): Result => ({ status: "ok", missing: [], unassessable: [], errors: [] });

function fieldsFor(tool: Tool, ids?: string[]): Field[] {
  if (!ids) return tool.fields;
  return ids.map((id) => {
    const f = tool.fields.find((x) => x.id === id);
    if (!f) throw new Error(`formula refers to unknown field: ${id}`);
    return f;
  });
}

/** 入力値を検証。範囲外・選択肢外は invalid。 */
export function isActive(f: Field, values: Values): boolean {
  return !f.showIf || values[f.showIf.fieldId] === f.showIf.equals;
}

export function validate(tool: Tool, values: Values, ids?: string[]): Result {
  const r = empty();
  for (const f of fieldsFor(tool, ids)) {
    if (!isActive(f, values)) continue;
    const v = values[f.id];
    if (v === undefined || v === "") {
      if (f.required) r.missing.push(f.id);
      continue;
    }
    if (v === UNKNOWN) {
      if (!f.unknownAllowed) r.errors.push(`${f.id}: 測定不能は選択できません`);
      else r.unassessable.push(f.id);
      continue;
    }
    if (v === NA) {
      if (!f.naAllowed) r.errors.push(`${f.id}: 適用不可は選択できません`);
      else r.unassessable.push(f.id);
      continue;
    }
    if (f.type === "number") {
      if (typeof v !== "number" || !Number.isFinite(v)) r.errors.push(`${f.id}: 数値ではありません`);
      else if ((f.min !== undefined && v < f.min) || (f.max !== undefined && v > f.max))
        r.errors.push(`${f.id}: 入力範囲外です（${f.min ?? ""}〜${f.max ?? ""}${f.unit ?? ""}）`);
    } else if (f.type === "enum") {
      if (!f.choices?.some((c) => c.value === v)) r.errors.push(`${f.id}: 選択肢にない値です`);
    } else if (f.type === "boolean") {
      if (typeof v !== "boolean") r.errors.push(`${f.id}: はい／いいえではありません`);
    }
  }
  if (r.errors.length) r.status = "invalid";
  else if (r.missing.length) r.status = "incomplete";
  else if (r.unassessable.length) r.status = "not_assessable";
  return r;
}

function band(bands: Band[], x: number): Band | undefined {
  return bands.find((b) => (b.min === undefined || x >= b.min) && (b.max === undefined || x <= b.max));
}

function applyBand(r: Result, b: Band | undefined) {
  if (!b) return;
  r.label = b.label.ja;
  r.note = b.note?.ja;
  r.level = b.level;
}

function round(x: number, d: number): number {
  const p = 10 ** d;
  return Math.round((x + Number.EPSILON) * p) / p;
}

const NAMED: Record<string, { args: string[]; fn: (a: Record<string, number>) => number }> = {
  ratio: { args: ["numerator", "denominator"], fn: (a) => a.numerator / a.denominator },
  product: { args: ["a", "b"], fn: (a) => a.a * a.b },
  // BMI = 体重kg / (身長m)^2
  bmi: { args: ["weightKg", "heightCm"], fn: (a) => a.weightKg / (a.heightCm / 100) ** 2 },
  // 滴下数(滴/分) = 輸液量mL × 1mLあたり滴数 ÷ 時間(分)
  dripRate: { args: ["volumeMl", "dropsPerMl", "minutes"], fn: (a) => (a.volumeMl * a.dropsPerMl) / a.minutes },
  // 流量(mL/時) = 輸液量mL ÷ 時間(時)
  flowRate: { args: ["volumeMl", "hours"], fn: (a) => a.volumeMl / a.hours },
  // 尿量(mL/kg/時) = 尿量mL ÷ 体重kg ÷ 時間(時)
  urineRate: { args: ["volumeMl", "weightKg", "hours"], fn: (a) => a.volumeMl / a.weightKg / a.hours },
};

function matches(cond: unknown, v: Value | undefined): boolean {
  if (v === undefined || v === UNKNOWN || v === NA) return false;
  if (typeof cond === "object" && cond !== null) {
    if ("in" in cond) return (cond as { in: unknown[] }).in.includes(v);
    if (typeof v !== "number") return false;
    const c = cond as { min?: number; max?: number };
    return (c.min === undefined || v >= c.min) && (c.max === undefined || v <= c.max);
  }
  return cond === v;
}

/** ツールの判定を実行。結果はメモリ上のみで扱い、保存しない。 */
export function evaluate(tool: Tool, values: Values): Result {
  const f: Formula = tool.formula;
  switch (f.kind) {
    case "none":
      return validate(tool, values);
    case "sum": {
      const fields = fieldsFor(tool, f.fieldIds).filter((x) => x.type === "enum" && isActive(x, values));
      const r = validate(tool, values, fields.map((x) => x.id));
      if (r.status !== "ok") return r;
      let total = 0;
      for (const fd of fields) {
        const v = values[fd.id];
        if (v === undefined) continue; // 任意項目の未入力
        const c = fd.choices!.find((x) => x.value === v)!;
        if (c.score === undefined) {
          r.status = "invalid";
          r.errors.push(`${fd.id}: 点数が定義されていません`);
          return r;
        }
        total += c.score;
      }
      r.score = total;
      applyBand(r, band(f.bands, total));
      if (f.anyScore && (f.anyScore.unlessTotalAtLeast === undefined || total < f.anyScore.unlessTotalAtLeast)) {
        const hit = fields.some((fd) => fd.choices!.find((x) => x.value === values[fd.id])?.score === f.anyScore!.score);
        if (hit) applyBand(r, f.anyScore.result);
      }
      return r;
    }
    case "decision-table": {
      const r = validate(tool, values);
      if (r.status !== "ok") return r;
      const hit = f.rules.find((rule) => Object.entries(rule.when).every(([id, c]) => matches(c, values[id])));
      const b = hit?.result ?? f.otherwise;
      if (!b) {
        r.status = "invalid";
        r.errors.push("判定表に該当する行がありません");
        return r;
      }
      applyBand(r, b);
      return r;
    }
    case "named": {
      const def = NAMED[f.name];
      const ids = def.args.map((a) => {
        const id = f.args[a];
        if (!id) throw new Error(`formula ${f.name}: missing arg ${a}`);
        return id;
      });
      const r = validate(tool, values, ids);
      if (r.status !== "ok") return r;
      const a: Record<string, number> = {};
      def.args.forEach((name, i) => (a[name] = values[ids[i]] as number));
      const x = def.fn(a);
      if (!Number.isFinite(x)) {
        r.status = "invalid";
        r.errors.push("計算できない入力です（0で割る等）");
        return r;
      }
      r.value = round(x, f.decimals);
      r.unit = f.unit;
      applyBand(r, band(f.bands, r.value));
      if (f.name === "bmi") {
        // 入力した身長での標準体重（BMI 22）と普通体重の範囲（BMI 18.5以上25未満）。日本肥満学会の基準
        const h2 = (a.heightCm / 100) ** 2;
        r.extras = [
          { label: "標準体重（BMI 22）", value: `${round(22 * h2, 1)} kg` },
          { label: "普通体重の範囲（BMI 18.5以上25未満）", value: `${round(18.5 * h2, 1)}〜${round(25 * h2, 1)} kg 未満` },
        ];
      }
      return r;
    }
  }
}

/** 登録されたゴールデンケースを全件実行し、不一致を返す（ビルド時・テストで使用）。 */
export function runTestCases(tool: Tool): string[] {
  const fails: string[] = [];
  for (const tc of tool.testCases) {
    const res = evaluate(tool, tc.values as Values);
    const e = tc.expect;
    if (res.status !== e.status) fails.push(`${tool.id} ${tc.name}: status ${res.status} != ${e.status}`);
    if (e.score !== undefined && res.score !== e.score && res.value !== e.score)
      fails.push(`${tool.id} ${tc.name}: value ${res.score ?? res.value} != ${e.score}`);
    if (e.label !== undefined && res.label !== e.label) fails.push(`${tool.id} ${tc.name}: label ${res.label} != ${e.label}`);
  }
  return fails;
}

// ---- 検索（日本語・英語・略語・全半角・ひらがな/カタカナ） ----
export function normalize(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)) // カタカナ→ひらがな
    .replace(/[\s\-_・/／]+/g, "");
}

export function searchTools(tools: Tool[], q: string, opts: { role?: string; category?: string } = {}): Tool[] {
  const nq = normalize(q);
  return tools
    .filter((t) => (!opts.role || t.roles.includes(opts.role as never)) && (!opts.category || t.category === opts.category))
    .map((t) => {
      if (!nq) return { t, s: 1 };
      const title = normalize(t.title.ja + (t.title.en ?? ""));
      const al = t.aliases.map(normalize);
      let s = 0;
      if (title.startsWith(nq)) s = 4;
      else if (title.includes(nq)) s = 3;
      else if (al.some((a) => a.startsWith(nq) || nq.startsWith(a))) s = 2.5;
      else if (al.some((a) => a.includes(nq))) s = 2;
      else if (normalize(t.summary.ja).includes(nq)) s = 1;
      return { t, s };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.t.id.localeCompare(b.t.id))
    .map((x) => x.t);
}

// ---- v4.0 カメラ計測（校正マーカーによる平面射影補正） ----
// 端末内の計算のみ。結果は推定値で、記録・送信しない。深さは扱わない。
export type Pt = { x: number; y: number };

/** 画像上の4点 src を平面上の4点 dst に写す射影変換（3x3, h33=1）を求める。解けなければ null。 */
export function homography(src: Pt[], dst: Pt[]): number[] | null {
  if (src.length !== 4 || dst.length !== 4) return null;
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i], { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  // ガウスの消去法（部分ピボット）
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) return null;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  return [...A.map((row, i) => row[8] / row[i]), 1];
}

export function applyH(H: number[], p: Pt): Pt {
  const w = H[6] * p.x + H[7] * p.y + H[8];
  return { x: (H[0] * p.x + H[1] * p.y + H[2]) / w, y: (H[3] * p.x + H[4] * p.y + H[5]) / w };
}

function isConvexQuad(q: Pt[]): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
    const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(z) < 1e-9) return false;
    const s = Math.sign(z);
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}

export interface MeasureInput {
  markerPx: Pt[];            // 画像上の基準マーカー四隅（左上→右上→右下→左下）
  markerMm: { w: number; h: number };
  outlinePx: Pt[];           // 画像上の輪郭点（利用者が確認・修正したもの）
  boundaryReviewed: boolean; // 輪郭と基準を利用者が目で確認した
}
export interface MeasureResult {
  ok: boolean;
  failureReason?: string;
  warnings: string[];
  longAxisMm?: number;
  perpendicularAxisMm?: number;
  productCm2?: number;       // 長径×直交最大径（DESIGN-R の大きさ評価に使う値）
  projectedAreaCm2?: number; // 輪郭から求める投影面積（別の値）
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export function measureWound(m: MeasureInput): MeasureResult {
  const warnings: string[] = [];
  const fail = (failureReason: string): MeasureResult => ({ ok: false, failureReason, warnings });
  if (m.markerPx.length !== 4) return fail("基準マーカーの四隅を指定してください");
  if (!(m.markerMm.w > 0 && m.markerMm.h > 0)) return fail("基準マーカーの実寸を入力してください");
  if (!isConvexQuad(m.markerPx)) return fail("基準マーカーの四隅の順番・位置を確認してください（左上→右上→右下→左下）");
  const sides = m.markerPx.map((p, i) => dist(p, m.markerPx[(i + 1) % 4]));
  if (Math.min(...sides) < 60) return fail("基準マーカーが小さすぎます。近づいて撮影してください");
  const r1 = Math.max(sides[0], sides[2]) / Math.min(sides[0], sides[2]);
  const r2 = Math.max(sides[1], sides[3]) / Math.min(sides[1], sides[3]);
  if (Math.max(r1, r2) > 2) return fail("撮影角度が大きすぎます。真上から撮影してください");
  if (Math.max(r1, r2) > 1.3) warnings.push("撮影角度が斜めです。誤差が大きくなります");
  if (m.outlinePx.length < 3) return fail("輪郭を3点以上指定してください");
  if (!m.boundaryReviewed) return fail("輪郭と基準マーカーを目で確認してください");
  const H = homography(m.markerPx, [{ x: 0, y: 0 }, { x: m.markerMm.w, y: 0 }, { x: m.markerMm.w, y: m.markerMm.h }, { x: 0, y: m.markerMm.h }]);
  if (!H) return fail("基準マーカーから補正を計算できません");
  const pts = m.outlinePx.map((p) => applyH(H, p));
  if (pts.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return fail("補正後の座標が不正です");
  // 長径：輪郭上の2点間の最大距離
  let L = 0, a = pts[0], b = pts[0];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const d = dist(pts[i], pts[j]);
    if (d > L) { L = d; a = pts[i]; b = pts[j]; }
  }
  if (L <= 0) return fail("輪郭が小さすぎます");
  // 直交する最大径：長径に直交する方向への投影幅
  const nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
  const proj = pts.map((p) => p.x * nx + p.y * ny);
  const W = Math.max(...proj) - Math.min(...proj);
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; area += p.x * q.y - q.x * p.y; }
  area = Math.abs(area) / 2;
  const span = Math.max(m.markerMm.w, m.markerMm.h);
  if (L > span * 6) warnings.push("基準マーカーに比べて範囲が大きく、誤差が増えます");
  const r = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;
  return { ok: true, warnings, longAxisMm: r(L, 1), perpendicularAxisMm: r(W, 1), productCm2: r((L * W) / 100, 2), projectedAreaCm2: r(area / 100, 2) };
}

// ---- v4.0 奥行きセンサー（LiDAR / ARKit sceneDepth）による計測 ----
// 画像上の輪郭点を深度マップとカメラの内部パラメータで3次元に戻し、最適な平面に投影して測る。
export interface DepthFrame {
  imageW: number; imageH: number;          // センサー向き（横長）の画像サイズ
  depthW: number; depthH: number;          // 深度マップのサイズ（例 256x192）
  depth: Float32Array;                     // メートル
  confidence?: Uint8Array;                 // 0 低 / 1 中 / 2 高
  fx: number; fy: number; cx: number; cy: number; // imageW x imageH 基準
}
export interface DepthMeasureInput {
  frame: DepthFrame;
  outlinePx: Pt[];          // 表示画像上の点
  displayRotation: 0 | 90;  // 90: 表示画像はセンサー画像を時計回りに90°回したもの（縦持ち）
  boundaryReviewed: boolean;
}
export interface DepthMeasureResult extends MeasureResult { distanceM?: number; planeRmsMm?: number; }

/** 表示画像の座標 → センサー画像の座標 */
export function displayToSensor(p: Pt, rot: 0 | 90, imageH: number): Pt {
  return rot === 90 ? { x: p.y, y: imageH - 1 - p.x } : p;
}

function sampleDepth(f: DepthFrame, u: number, v: number): { z: number; conf: number } | null {
  const dx = Math.round((u / f.imageW) * f.depthW - 0.5), dy = Math.round((v / f.imageH) * f.depthH - 0.5);
  const zs: number[] = []; let conf = 2;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const x = dx + i, y = dy + j;
    if (x < 0 || y < 0 || x >= f.depthW || y >= f.depthH) continue;
    const z = f.depth[y * f.depthW + x];
    if (Number.isFinite(z) && z > 0) { zs.push(z); if (f.confidence) conf = Math.min(conf, f.confidence[y * f.depthW + x]); }
  }
  if (!zs.length) return null;
  zs.sort((a, b) => a - b);
  return { z: zs[Math.floor(zs.length / 2)], conf };
}

function symEig3(m: number[][]): { values: number[]; vectors: number[][] } {
  // ヤコビ法（3x3 対称行列）。vectors[k] は固有ベクトル（列ではなく行で返す）
  const a = m.map((r) => r.slice()); const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 50; it++) {
    let p = 0, q = 1;
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) if (Math.abs(a[i][j]) > Math.abs(a[p][q])) { p = i; q = j; }
    if (Math.abs(a[p][q]) < 1e-12) break;
    const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]);
    const c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
    for (let k = 0; k < 3; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
    for (let k = 0; k < 3; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
  }
  return { values: [a[0][0], a[1][1], a[2][2]], vectors: [0, 1, 2].map((k) => [v[0][k], v[1][k], v[2][k]]) };
}

/** 平面上の2D点（mm）から長径・直交最大径・積・面積を出す */
export function planarStats(pts: Pt[]): { longAxisMm: number; perpendicularAxisMm: number; productCm2: number; projectedAreaCm2: number } | null {
  if (pts.length < 3) return null;
  let L = 0, a = pts[0], b = pts[0];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const d = dist(pts[i], pts[j]); if (d > L) { L = d; a = pts[i]; b = pts[j]; } }
  if (L <= 0) return null;
  const nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
  const proj = pts.map((p) => p.x * nx + p.y * ny);
  const W = Math.max(...proj) - Math.min(...proj);
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; area += p.x * q.y - q.x * p.y; }
  const r = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;
  return { longAxisMm: r(L, 1), perpendicularAxisMm: r(W, 1), productCm2: r((L * W) / 100, 2), projectedAreaCm2: r(Math.abs(area) / 200, 2) };
}

export function measureWithDepth(m: DepthMeasureInput): DepthMeasureResult {
  const warnings: string[] = [];
  const fail = (failureReason: string): DepthMeasureResult => ({ ok: false, failureReason, warnings });
  const f = m.frame;
  if (!f || f.depth.length !== f.depthW * f.depthH) return fail("深度データを取得できませんでした。もう一度撮影してください");
  if (m.outlinePx.length < 3) return fail("輪郭を3点以上指定してください");
  if (!m.boundaryReviewed) return fail("輪郭を目で確認してください");
  const P: number[][] = []; let lowConf = 0;
  for (const dp of m.outlinePx) {
    const s = displayToSensor(dp, m.displayRotation, f.imageH);
    const d = sampleDepth(f, s.x, s.y);
    if (!d) return fail("一部の点で深度を取得できません。距離を変えて撮影してください");
    if (d.conf < 1) lowConf++;
    P.push([((s.x - f.cx) * d.z) / f.fx, ((s.y - f.cy) * d.z) / f.fy, d.z]);
  }
  if (lowConf / P.length > 0.2) return fail("深度の信頼度が低い点が多すぎます。明るさ・距離（20〜50cm程度）を調整してください");
  const zMed = P.map((p) => p[2]).sort((a, b) => a - b)[Math.floor(P.length / 2)];
  if (zMed < 0.1 || zMed > 1.0) return fail("距離が近すぎるか遠すぎます（10cm〜1m の範囲で撮影してください）");
  if (zMed > 0.6) warnings.push("距離が離れています。近づくと誤差が減ります");
  const c = [0, 1, 2].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length);
  const cov = [0, 1, 2].map((i) => [0, 1, 2].map((j) => P.reduce((s, p) => s + (p[i] - c[i]) * (p[j] - c[j]), 0) / P.length));
  const { values, vectors } = symEig3(cov);
  const order = [0, 1, 2].sort((i, j) => values[i] - values[j]);
  const n = vectors[order[0]], e1 = vectors[order[2]], e2 = vectors[order[1]];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rms = Math.sqrt(P.reduce((s, p) => s + dot([p[0] - c[0], p[1] - c[1], p[2] - c[2]], n) ** 2, 0) / P.length) * 1000;
  if (rms > 8) return fail("表面の凹凸・曲面が大きく、平面として測れません");
  if (rms > 3) warnings.push("表面に曲面があります。誤差が大きくなります");
  const pts2 = P.map((p) => { const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; return { x: dot(d, e1) * 1000, y: dot(d, e2) * 1000 }; });
  const st = planarStats(pts2);
  if (!st) return fail("輪郭が小さすぎます");
  return { ok: true, warnings, ...st, distanceM: Math.round(zMed * 100) / 100, planeRmsMm: Math.round(rms * 10) / 10 };
}

// ---- v4.0 自動提案（タップした領域から、マーカーの四隅・輪郭の候補を出す。利用者が確認・修正する） ----
export interface RGBAImage { width: number; height: number; data: Uint8ClampedArray | Uint8Array }

/** シード点から色の近い連結領域を求める（Lab 近似ではなく RGB 距離）。戻り値は 0/1 のマスク */
export function regionGrow(img: RGBAImage, seed: Pt, tol = 40, maxFrac = 0.6): Uint8Array | null {
  const { width: w, height: h, data } = img;
  const sx = Math.round(seed.x), sy = Math.round(seed.y);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return null;
  // シード周辺 5x5 の平均色を基準にする
  let r0 = 0, g0 = 0, b0 = 0, n0 = 0;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    const x = Math.min(w - 1, Math.max(0, sx + i)), y = Math.min(h - 1, Math.max(0, sy + j)), k = (y * w + x) * 4;
    r0 += data[k]; g0 += data[k + 1]; b0 += data[k + 2]; n0++;
  }
  r0 /= n0; g0 /= n0; b0 /= n0;
  const mask = new Uint8Array(w * h); const st = [sy * w + sx]; mask[st[0]] = 1; let count = 1; const t2 = tol * tol;
  while (st.length) {
    const idx = st.pop()!; const x = idx % w, y = (idx - x) / w;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx; if (mask[ni]) continue;
      const k = ni * 4, dr = data[k] - r0, dg = data[k + 1] - g0, db = data[k + 2] - b0;
      if (dr * dr + dg * dg + db * db <= t2) { mask[ni] = 1; count++; st.push(ni); if (count > maxFrac * w * h) return null; }
    }
  }
  return count >= 30 ? mask : null;
}

/** マスクから四角形の四隅（左上→右上→右下→左下）を推定。回転も 0〜90° で探索 */
export function quadFromMask(mask: Uint8Array, w: number, h: number): Pt[] | null {
  const pts: Pt[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x] && (x === 0 || !mask[y * w + x - 1] || x === w - 1 || !mask[y * w + x + 1] || y === 0 || !mask[(y - 1) * w + x] || y === h - 1 || !mask[(y + 1) * w + x])) pts.push({ x, y });
  if (pts.length < 8) return null;
  let best: Pt[] | null = null, bestA = 0;
  for (let deg = 0; deg < 90; deg += 3) {
    const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
    const ext = [(p: Pt) => -(p.x * c + p.y * s) - (-p.x * s + p.y * c), (p: Pt) => (p.x * c + p.y * s) - (-p.x * s + p.y * c), (p: Pt) => (p.x * c + p.y * s) + (-p.x * s + p.y * c), (p: Pt) => -(p.x * c + p.y * s) + (-p.x * s + p.y * c)];
    const q = ext.map((fn) => pts.reduce((m, p) => (fn(p) > fn(m) ? p : m), pts[0]));
    let a = 0; for (let i = 0; i < 4; i++) { const p = q[i], r = q[(i + 1) % 4]; a += p.x * r.y - r.x * p.y; }
    a = Math.abs(a) / 2;
    if (a > bestA) { bestA = a; best = q; }
  }
  if (!best) return null;
  // 画像上の向きで並べ直す：重心からの角度順、左上（x+y 最小）から時計回り
  const cx = best.reduce((s, p) => s + p.x, 0) / 4, cy = best.reduce((s, p) => s + p.y, 0) / 4;
  const sorted = best.slice().sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx));
  const start = sorted.reduce((bi, p, i) => (p.x + p.y < sorted[bi].x + sorted[bi].y ? i : bi), 0);
  return [0, 1, 2, 3].map((i) => sorted[(start + i) % 4]);
}

/** マスクの輪郭を重心からの放射方向で n 点に間引いた多角形 */
export function outlineFromMask(mask: Uint8Array, w: number, h: number, n = 24): Pt[] | null {
  let cx = 0, cy = 0, cnt = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) { cx += x; cy += y; cnt++; }
  if (cnt < 30) return null;
  cx /= cnt; cy /= cnt;
  const out: Pt[] = [];
  const maxR = Math.hypot(w, h);
  for (let k = 0; k < n; k++) {
    const t = (2 * Math.PI * k) / n, dx = Math.cos(t), dy = Math.sin(t);
    let last: Pt | null = null;
    for (let r = 0; r < maxR; r += 1) {
      const x = Math.round(cx + dx * r), y = Math.round(cy + dy * r);
      if (x < 0 || y < 0 || x >= w || y >= h) break;
      if (mask[y * w + x]) last = { x, y };
    }
    if (last) out.push(last);
  }
  return out.length >= 3 ? out : null;
}
