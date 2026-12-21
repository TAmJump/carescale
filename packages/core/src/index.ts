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
