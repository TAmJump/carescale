// CARE SCALE content schema.
// ツール1件 = content/tools/*.json 1ファイル。公開可否はビルド時に判定する（scripts/build-content.mjs）。
import { z } from "zod";

export const Localized = z.object({ ja: z.string(), en: z.string().optional() });
export type Localized = z.infer<typeof Localized>;

export const Role = z.enum(["care", "nurse", "ems"]); // 介護・看護・救急（表示対象の分類。業務権限の許可ではない）
export const ToolType = z.enum(["VISUAL", "CHOICE", "CALC", "TABLE", "AUDIO", "FLOW"]);
/** 画面に出す種類名（英語の内部名は出さない） */
export const TYPE_LABEL: Record<z.infer<typeof ToolType>, string> = { VISUAL: "図で確認", CHOICE: "評価・点数", CALC: "計算", TABLE: "早見表", AUDIO: "音で確認", FLOW: "確認の手順" };
export const ToolStatus = z.enum(["draft", "demo", "review", "published", "retired"]); // review＝内容入力済み・監修/許諾前の確認版
export const Category = z.enum([
  "skin", "excretion", "circulation", "neuro", "lab", "rehab", "emergency", "nutrition", "special",
]);

export const Choice = z.object({
  value: z.union([z.string(), z.number()]),
  label: Localized,
  score: z.number().optional(),
  description: Localized.optional(),
});

export const Field = z.object({
  id: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]*$/),
  label: Localized,
  help: Localized.optional(),
  type: z.enum(["enum", "number", "boolean"]),
  required: z.boolean().default(true),
  unit: z.string().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
  choices: z.array(Choice).optional(),
  unknownAllowed: z.boolean().default(true), // 「測定不能」を選べる
  naAllowed: z.boolean().default(false), // 「適用不可」を選べる
  sourceRef: z.string().optional(),
  showIf: z.object({ fieldId: z.string(), equals: z.union([z.string(), z.number(), z.boolean()]) }).optional(), // 条件付きで表示・評価する項目
});
export type Field = z.infer<typeof Field>;

const Band = z.object({
  min: z.number().optional(),
  max: z.number().optional(),
  label: Localized,
  note: Localized.optional(),
  level: z.enum(["info", "caution", "alert"]).default("info"),
});
export type Band = z.infer<typeof Band>;

const Condition = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.object({ in: z.array(z.union([z.string(), z.number()])) }).strict(),
  z.object({ min: z.number().optional(), max: z.number().optional() }).strict(),
]);

// evalや任意コードは使わない。許可した種類（allowlist）だけを実装する。
export const Formula = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("none"),
    validated: z.boolean().default(false),
  }),
  z.object({
    kind: z.literal("sum"),
    fieldIds: z.array(z.string()).optional(), // 省略時は全 enum フィールド
    bands: z.array(Band).default([]),
    // 単一項目が指定点に達したときの区分（例：NEWS2 の「いずれか1項目が3点」）。合計の区分より優先度が低い場合のみ適用
    anyScore: z.object({ score: z.number(), result: Band, unlessTotalAtLeast: z.number().optional() }).optional(),
    validated: z.boolean().default(false),
  }),
  z.object({
    kind: z.literal("decision-table"),
    rules: z.array(z.object({ when: z.record(z.string(), Condition), result: Band })),
    otherwise: Band.optional(),
    validated: z.boolean().default(false),
  }),
  z.object({
    kind: z.literal("named"),
    name: z.enum(["ratio", "product", "bmi", "dripRate", "flowRate", "urineRate"]),
    args: z.record(z.string(), z.string()), // 関数の引数名 -> fieldId
    decimals: z.number().int().min(0).max(4).default(1),
    unit: z.string().optional(),
    bands: z.array(Band).default([]),
    validated: z.boolean().default(false),
  }),
]);
export type Formula = z.infer<typeof Formula>;

export const Asset = z.object({
  id: z.string(),
  kind: z.enum(["image", "diagram", "audio"]),
  publicPath: z.string().optional(), // 未収録の場合は空
  alt: Localized,
  caption: Localized.optional(),
  isPhoto: z.boolean().default(false), // 実写か模式図か
  copyright: z.string().optional(),
  approvalId: z.string().nullable().default(null),
  clinicalReviewed: z.boolean().default(false),
  // v4.0 素材台帳
  group: z.string().optional(),
  frameEmbedded: z.boolean().default(true), // PNG 内に四角枠があるか（false のときだけ CSS で枠を付ける）
  skinTone: z.enum(["1", "2", "3", "4"]).optional(), // 肌色の見え方の例（1 明るい〜4 濃い）。人種・疾患の推定には使わない
  sha256: z.string().optional(),
});

export const TableBlock = z.object({
  columns: z.array(Localized),
  rows: z.array(z.array(z.string())),
  population: Localized.optional(),
  note: Localized.optional(),
});

export const FlowNode = z.object({
  id: z.string(),
  text: Localized,
  options: z.array(z.object({ label: Localized, next: z.string() })).default([]),
  end: z.object({ level: z.enum(["info", "caution", "alert"]), message: Localized }).optional(),
});

export const TestCase = z.object({
  name: z.string(),
  values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  expect: z.object({
    status: z.enum(["ok", "incomplete", "not_assessable", "invalid"]),
    score: z.number().optional(),
    label: z.string().optional(),
  }),
});

const RightState = z.enum(["pending", "approved", "denied", "not_required"]);
const ok = (r: string) => r === "approved" || r === "not_required";

export const Tool = z.object({
  id: z.string().regex(/^(T\d{3}|DEMO-\d{3})$/),
  slug: z.string(),
  category: Category,
  type: ToolType,
  status: ToolStatus,
  icon: z.enum(["skin","excretion","respiratory","circulation","brain","pupil","lab","infusion","adl","rom","nutrition","pain","emergency","infection","pediatric","communication"]).optional(),
  title: Localized,
  summary: Localized,
  roles: z.array(Role).min(1),
  aliases: z.array(z.string()).default([]),
  target: Localized.optional(),
  exclusions: Localized.optional(),
  observationPoints: z.array(Localized).default([]),
  cautions: z.array(Localized).default([]),
  limits: z.array(Localized).default([]), // 画像・アプリで判定できないこと
  contentVersion: z.string(),
  standardEdition: z.string().optional(),
  fields: z.array(Field).default([]),
  formula: Formula.default({ kind: "none", validated: false }),
  table: TableBlock.optional(),
  flow: z.object({ start: z.string(), nodes: z.array(FlowNode) }).optional(),
  assets: z.array(Asset).default([]),
  referenceIds: z.array(z.string()).default([]),
  sourceCandidates: z.string().optional(), // 出典候補（要確定）
  // 正式素材・利用許諾台帳（v1.0）の状態。公開可否の判定には使わない（判定は rights / clinicalReview）
  ledger: z.object({
    status: z.enum(["条件付き利用候補", "許諾照会", "原典・権利未確認", "原典確認済・条件未確認", "関連資料確認済"]),
    holder: z.string(),
    links: z.array(z.object({ label: z.string(), url: z.string().url() })).default([]),
    action: z.string(),
    updatedAt: z.string(),
  }).optional(),
  rights: z.object({
    status: z.enum(["pending", "approved", "denied", "not_required"]),
    approvalId: z.string().nullable(),
    // v1.1：画面表示・紙印刷・PDF配布で許諾範囲が異なるため個別に管理
    display: RightState.default("pending"),
    print: RightState.default("pending"),
    pdfDistribution: RightState.default("pending"),
  }),
  // v1.1 早見表（詳細画面の既定表示）
  quickView: z.object({
    enabled: z.boolean().default(false),
    type: z.enum(["visual-grid", "table", "scale", "steps", "placeholder", "fields", "flow"]),
    panels: z.array(z.object({ label: Localized, assetId: z.string().optional(), note: Localized.optional() })).default([]),
    approvedAssetIds: z.array(z.string()).default([]),
    referenceIds: z.array(z.string()).default([]),
    reviewedVersion: z.string().nullable().default(null),
  }).optional(),
  // v1.1 印刷カード
  printCard: z.object({
    enabled: z.boolean().default(false),
    printRightsApproved: z.boolean().default(false),
    redistributionApproved: z.boolean().default(false),
    paperSizes: z.array(z.enum(["card", "a6", "a5"])).default(["card"]),
    colorRequired: z.boolean().default(false),
    templateVersion: z.string().default("1"),
    approvedAssetIds: z.array(z.string()).default([]),
  }).optional(),
  // v4.0 外観ギャラリー（画像直下に日本語ラベル）。position=first は早見表より前に出す
  gallery: z.array(z.object({
    title: Localized,
    note: Localized.optional(),
    assetIds: z.array(z.string()).min(1),
    skinFilter: z.boolean().default(false), // 対象選択の肌色で絞り込む
    position: z.enum(["first", "after"]).default("first"),
  })).default([]),
  // v4.0 対象年齢（対象選択の年齢と照合して注意を出す。保存しない）
  ageRange: z.object({ min: z.number().optional(), max: z.number().optional(), note: Localized }).optional(),
  // 項目ごとのイメージ画像。キー：hero／fieldId=value（選択肢）／fieldId（項目）／row{n}（表の行）／ノードID（確認の手順）／point{n}
  itemImages: z.record(z.string(), z.string()).default({}), // キー → assets[].id
  // しくみの説明（早見表のすぐ下に、閉じずに表示する）
  explainer: z.array(z.object({ heading: Localized, body: z.array(Localized).default([]), table: TableBlock.optional() })).default([]),
  sourceVerified: z.boolean().default(false), // 原典・版の照合済み
  regulatoryReview: z.object({ status: z.enum(["pending", "completed", "not_required"]), note: z.string().optional() }).default({ status: "pending" }), // 医療機器該当性の確認
  clinicalReview: z.object({
    status: z.enum(["pending", "approved", "rejected"]),
    reviewedAt: z.string().nullable(),
    reviewerId: z.string().nullable(),
  }),
  permissions: z.object({
    cameraLocal: z.boolean().default(false),
    aiReference: z.boolean().default(false),
    aiClinicalImage: z.literal(false).default(false),
    measureLocal: z.boolean().default(false), // v4.0 校正マーカーによる平面計測（端末内・推定値）
  }),
  testCases: z.array(TestCase).default([]),
});
export type Tool = z.infer<typeof Tool>;
export type ToolInput = z.input<typeof Tool>;

export const Reference = z.object({
  id: z.string(),
  title: z.string(),
  org: z.string().optional(),
  edition: z.string().optional(),
  url: z.string().url().optional(),
  accessedAt: z.string().optional(),
  permissionStatus: z.enum(["pending", "approved", "denied", "not_required"]),
  notes: z.string().optional(),
});
export type Reference = z.infer<typeof Reference>;

export const Manifest = z.object({
  mode: z.enum(["demo", "production"]),
  contentVersion: z.string(),
  builtAt: z.string(),
  expiresAt: z.string(),
  hash: z.string(),
  tools: z.array(Tool),
  references: z.array(Reference),
  papers: z.array(z.lazy(() => PaperModel)).default([]),
});
export type Manifest = z.infer<typeof Manifest>;

export const CATEGORY_LABEL: Record<z.infer<typeof Category>, { ja: string; glyph: string; icon: string }> = {
  skin: { ja: "褥瘡・皮膚", glyph: "▤", icon: "skin" },
  excretion: { ja: "排泄", glyph: "◉", icon: "excretion" },
  circulation: { ja: "呼吸・循環", glyph: "⌁", icon: "circulation" },
  neuro: { ja: "意識・神経", glyph: "◔", icon: "brain" },
  emergency: { ja: "救急", glyph: "！", icon: "emergency" },
  lab: { ja: "検査・処置", glyph: "≡", icon: "lab" },
  rehab: { ja: "ADL・運動", glyph: "↔", icon: "adl" },
  nutrition: { ja: "栄養・嚥下・疼痛", glyph: "◇", icon: "nutrition" },
  special: { ja: "認知症・小児等", glyph: "○", icon: "pediatric" },
};

export const ROLE_LABEL = { care: "介護", nurse: "看護", ems: "救急" } as const;

// ---- v1.1 公開・印刷条件 ----
// 表示：clinicalReview approved AND rights.display approved AND（早見表があれば）standardVersion == reviewedVersion
export function canDisplay(t: Tool): boolean {
  if (t.status === "demo" || t.status === "review") return true;
  if (t.status !== "published" || t.clinicalReview.status !== "approved" || !ok(t.rights.display)) return false;
  // 利用許諾台帳 v1.0：release = source_verified && rights_verified && clinical_review_signed && software_tested && regulatory_review_completed
  if (!t.sourceVerified || t.regulatoryReview.status === "pending") return false;
  if (t.quickView?.enabled && t.quickView.reviewedVersion !== (t.standardEdition ?? null)) return false;
  return true;
}
export function canPrint(t: Tool): boolean {
  const pc = t.printCard;
  if (!pc?.enabled) return false;
  if (t.status === "demo" || t.status === "review") return true;
  return canDisplay(t) && pc.printRightsApproved && ok(t.rights.print);
}
export function canPdf(t: Tool): boolean {
  if (!canPrint(t)) return false;
  if (t.status === "demo" || t.status === "review") return true;
  return !!t.printCard?.redistributionApproved && ok(t.rights.pdfDistribution);
}

// ホームの頻用ショートカット（v1.1）。先頭から順に、公開済みのツールを開く
/** 新画風のホーム・ナビ用画像（第2回納品）。カテゴリ → 画像 */
export const HOME_ICON: Record<string, string> = {
  skin: "/img/v4/home_skin.webp", excretion: "/img/v4/home_excretion.webp", circulation: "/img/v4/home_circulation.webp",
  neuro: "/img/v4/home_neuro.webp", lab: "/img/v4/home_lab.webp", emergency: "/img/v4/home_emergency.webp",
  rehab: "/img/v4/home_rehab.webp", nutrition: "/img/v4/home_nutrition.webp", special: "/img/v4/home_special.webp",
  pupil: "/img/v4/quick_pupil.webp", pain: "/img/v4/quick_pain.webp",
};
export const SHORTCUTS: { key: string; label: string; glyph: string; icon: string; ids: string[] }[] = [
  { key: "pressure", label: "褥瘡", glyph: "▤", icon: "skin", ids: ["T001", "T002", "DEMO-001"] },
  { key: "stool", label: "便の性状", glyph: "◉", icon: "excretion", ids: ["T013", "DEMO-002"] },
  { key: "vitals", label: "バイタル", glyph: "⌁", icon: "circulation", ids: ["T023", "DEMO-005"] },
  { key: "conscious", label: "意識・瞳孔", glyph: "◔", icon: "pupil", ids: ["T035", "T036", "T039", "DEMO-003"] },
  { key: "pain", label: "疼痛", glyph: "◇", icon: "pain", ids: ["T084", "DEMO-008"] },
  { key: "labs", label: "血液検査", glyph: "≡", icon: "lab", ids: ["T045", "DEMO-009"] },
];

// ---- v1.2 印刷用紙マスター ----
const Mm = z.number().nullable();
export const PaperModel = z.object({
  id: z.string(), manufacturer: z.string(), model: z.string(), jan: z.string().nullable(),
  sheetWidthMm: z.number(), sheetHeightMm: z.number(), cardWidthMm: z.number(), cardHeightMm: z.number(),
  rows: z.number().int(), cols: z.number().int(),
  marginLeftMm: Mm, marginTopMm: Mm, pitchXMm: Mm, pitchYMm: Mm,
  cutType: z.enum(["uncut", "precut"]),
  printerTypes: z.array(z.enum(["laser", "inkjet"])),
  duplex: z.boolean().nullable(),
  waterResistance: z.enum(["none", "water-resistant", "laminate"]),
  thicknessMm: Mm,
  printerSettings: z.string(),
  purchaseLinks: z.array(z.object({ label: z.string(), url: z.string().url() })),
  sourceUrls: z.array(z.string().url()),
  checkedAt: z.string(),
  layoutVerified: z.boolean(),
  templateVersion: z.string(),
  // passed：出荷前に実機試験済み／device：各端末で試し刷り・寸法確認をすれば本印刷可／pending：本印刷不可
  QAStatus: z.enum(["passed", "device", "pending"]),
  note: z.string().optional(),
});
export type PaperModel = z.infer<typeof PaperModel>;

/** 本印刷（製品専用PDF）を許可してよいか。deviceOk はその端末で試し刷り確認済みか。 */
export function paperPrintable(p: PaperModel, deviceOk: boolean): { ok: boolean; reason?: string } {
  const layout = [p.marginLeftMm, p.marginTopMm, p.pitchXMm, p.pitchYMm];
  if (p.cutType === "precut" && (!p.layoutVerified || layout.some((v) => v === null)))
    return { ok: false, reason: "面付け（余白・間隔）が未確認のため、本印刷はまだできません。" };
  if (p.QAStatus === "pending") return { ok: false, reason: "実機試験が済んでいないため、本印刷はまだできません。" };
  if (p.QAStatus === "device" && !deviceOk) return { ok: false, reason: "先に普通紙で試し刷りし、寸法を確認してください。" };
  return { ok: true };
}

/** 「DESIGN-R 2020（Depth・…：褥瘡状態評価スケール）」→ ["DESIGN-R 2020", "Depth・…：褥瘡状態評価スケール"]。正式名称が無ければ [title, ""] */
export function splitTitle(title: string): [string, string] {
  const m = title.match(/^(.+?)（(.+)）$/);
  if (m && /[A-Za-z]/.test(m[2]) && !/[（）]/.test(m[1])) return [m[1], m[2]];
  return [title, ""];
}

/** 項目のイメージ画像（なければ undefined） */
export function itemImage(tool: Tool, key: string) {
  const id = tool.itemImages?.[key];
  return id ? tool.assets.find((a) => a.id === id) : undefined;
}
