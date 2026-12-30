import hashlib
# -*- coding: utf-8 -*-
"""
指示書 v4.0：四角枠イラスト（117点）を各ツールに割り当てる。content_v1.py の後に実行する。
- 旧 v2 画像（img/draft）は臨床画面に使わない（フォールバックもしない）。
- 画像はすべて独自制作の監修前イラスト。正式尺度の分類コードには対応付けない（関連図として表示）。
- 外観（創傷・皮膚・便・尿など）は早見表より前に出す。器具・体位などは早見表の後。
"""
import json, glob, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOLS = os.path.join(ROOT, "content", "tools")
MAN = json.load(open(os.path.join(ROOT, "content", "assets", "v4", "asset_manifest.json"), encoding="utf-8"))
A = {a["assetId"]: a for a in MAN["assets"]}
def L(s): return {"ja": s}

def asset(aid):
    a = A[aid]
    d = {"id": aid, "kind": "image", "publicPath": f"/img/v4/{aid}.webp", "alt": L(a["alt"]), "caption": L(a["jaLabel"]),
         "isPhoto": False, "copyright": "独自制作イラスト（sやるゼ！ 素材 v4.0）・医療監修前", "approvalId": None, "clinicalReviewed": False,
         "group": a["group"], "frameEmbedded": aid.startswith("wound_detail_"), "sha256": hashlib.sha256(open(os.path.join(ROOT, "apps", "web", "public", "img", "v4", f"{aid}.webp"), "rb").read()).hexdigest()}  # 第3回納品は枠・文字なし（白背景）。SITE-wound（創傷の外観）は生成拒否のため旧画像＝枠入りのまま
    if aid.startswith("skin_tone_"):
        n = int(aid.rsplit("_", 1)[1]); d["skinTone"] = str((n - 1) % 4 + 1)
    return d

def G(title, ids, note=None, skin=False, pos="first"):
    g = {"title": L(title), "assetIds": ids, "skinFilter": skin, "position": pos}
    if note: g["note"] = L(note)
    return g

SKIN_ALL = [f"skin_tone_{i}" for i in range(1, 9)]
SKIN_CHANGE = [f"skin_tone_{i}" for i in range(5, 9)]
WOUND = ["wound_detail_granulation", "wound_detail_slough", "wound_detail_eschar", "wound_detail_red_surround"]
GAUZE = ["gauze_dry", "gauze_spot", "gauze_large", "gauze_wet"]
STOOL = [f"stool_{i}" for i in range(1, 8)]
FLUID = ["fluid_clear", "fluid_light", "fluid_pale", "fluid_gold", "fluid_amber", "fluid_pink", "fluid_brown", "fluid_green"]
POSTURE = ["supine", "lateral", "prone", "raised", "edge_sit", "stand", "walker_pose", "wheelchair_pose"]
MOBILITY = ["sit", "stand_up", "transfer", "cane_walk", "walker", "wheelchair", "eat", "brush"]
FOOD = ["regular", "bite_size", "minced", "puree", "pudding", "thick_spoon", "thin_spoon", "drink"]  # thin_spoon は第3回でスプーン描写に作り直し済み
NOT_SCALE = "外観の観察例。図だけで判定しないでください。"
SKIN_NOTE = "肌の色によって発赤・暗色変化の見え方が変わる例。熱感・硬さ・痛み・指押しでの消退も確認してください。"

ASSIGN = {
  "T001": dict(gallery=[G("創傷の外観（観察例）", WOUND, NOT_SCALE), G("肌の色による見え方（観察例）", SKIN_ALL, SKIN_NOTE, skin=True),
                         G("ガーゼの湿り具合（滲出液の観察例）", GAUZE, "滲出液の点数はドレッシング交換の頻度で決めます。ガーゼの見た目だけで採点しないでください。"),
                         G("大きさの測り方", ["axes_demo", "marker_demo", "ruler"], "長径と、それに直交する最大径を測ります。", pos="after")], measure=True),
  "T002": dict(gallery=[G("肌の色による見え方（観察例）", SKIN_ALL, SKIN_NOTE, skin=True), G("創傷の外観（観察例）", WOUND, NOT_SCALE)]),
  "T005": dict(gallery=[G("創傷の外観（観察例）", WOUND, NOT_SCALE)], measure=True),
  "T006": dict(gallery=[G("肌の色による見え方（観察例）", SKIN_ALL, SKIN_NOTE, skin=True)]),
  "T007": dict(gallery=[G("肌の色による見え方（観察例）", SKIN_ALL, SKIN_NOTE, skin=True), G("指押しでの確認", ["skin_press"], pos="after")]),
  "T008": dict(gallery=[G("観察する場所・方法", ["skin_press", "ankle"], pos="after")]),
  "T009": dict(gallery=[G("ガーゼの湿り具合（観察例）", GAUZE, "量はドレッシング交換の頻度と合わせて記録します。")]),
  "T010": dict(gallery=[G("創傷の外観（観察例）", WOUND, NOT_SCALE)], measure=True),
  "T011": dict(gallery=[G("局所の色の変化（観察例）", SKIN_CHANGE, SKIN_NOTE, skin=True)], measure=True),
  "T013": dict(grid=("便の形状の比較", STOOL), numbered="タイプ", note="形状7例を同じ条件で並べた独自イラスト。色・量は別に評価します。"),
  "T014": dict(gallery=[G("形状の例（色・性状は別に観察）", STOOL, pos="after")]),
  "T016": dict(grid=("尿などの色の観察例", FLUID), note="照明・容器・画面で色は変わります。色だけで原因を判断しないでください。"),
  "T017": dict(gallery=[G("使う器具", ["specimen_cup"], pos="after")]),
  "T018": dict(gallery=[G("色の観察例", ["fluid_gold", "fluid_green", "fluid_brown", "fluid_pink"], "色だけで原因を判断しないでください。")]),
  "T019": dict(gallery=[G("観察部位", ["body_front"], pos="after")]),
  "T020": dict(gallery=[G("観察部位", ["body_front"], pos="after")]),
  "T022": dict(gallery=[G("観察する場所", ["mouth", "skin_press"], pos="after"), G("尿の色の例", ["fluid_pale", "fluid_gold", "fluid_amber"], "色だけで脱水を判断しないでください。", pos="after")]),
  "T023": dict(gallery=[G("測定に使う器具", ["bp_cuff", "thermometer", "pulse_ox", "stethoscope"], pos="after")]),
  "T024": dict(gallery=[G("測定に使う器具", ["bp_cuff", "thermometer", "pulse_ox", "stethoscope"], pos="after")]),
  "T028": dict(gallery=[G("聴診", ["stethoscope", "body_front", "body_back"], pos="after")]),
  "T029": dict(gallery=[G("聴診", ["stethoscope", "body_front"], pos="after")]),
  "T030": dict(gallery=[G("装着する部位", ["body_front"], pos="after")]),
  "T032": dict(gallery=[G("観察する場所", ["skin_press", "ankle"], pos="after")]),
  "T033": dict(gallery=[G("酸素投与の器具", ["nasal_cannula", "oxygen_mask", "oxygen_cylinder"])]),
  "T034": dict(gallery=[G("観察する場所", ["mouth", "body_front"], pos="after")]),
  "T039": dict(gallery=[G("観察", ["eye", "closed_eye", "penlight"])]),
  "T052": dict(gallery=[G("採血の器具", ["blood_tubes", "syringe", "specimen_cup"], "キャップの色はメーカーで異なります。ラベルで確認してください。", pos="after")]),
  "T053": dict(gallery=[G("採血管", ["blood_tubes"], pos="after")]),
  "T054": dict(gallery=[G("器具", ["iv_bag"], pos="after")]),
  "T055": dict(gallery=[G("器具", ["iv_bag"], pos="after")]),
  "T056": dict(gallery=[G("器具", ["iv_cannula", "syringe"], "色・太さは製品の表示で確認してください。図は実寸ではありません。", pos="after")]),
  "T057": dict(gallery=[G("防護具", ["gloves"], pos="after")]),
  "T058": dict(gallery=[G("個人防護具", ["gown", "mask", "shield", "gloves"])]),
  "T061": dict(gallery=[G("日常生活動作", MOBILITY, pos="after")]),
  "T063": dict(gallery=[G("移動の方法", ["cane_walk", "walker", "wheelchair"], pos="after")]),
  "T064": dict(gallery=[G("測定の流れ", ["sit", "stand_up", "cane_walk"], pos="after")]),
  "T065": dict(gallery=[G("移乗", ["transfer", "wheelchair", "stand_up", "edge_sit"])]),
  "T066": dict(gallery=[G("歩行・姿勢", ["stand", "cane_walk", "walker", "walker_pose"])]),
  "T067": dict(gallery=[G("体位", ["supine", "lateral", "edge_sit"], pos="after")]),
  "T068": dict(grid=("体位・肢位", POSTURE)),
  "T072": dict(gallery=[G("使う器具", ["pulse_ox", "bp_cuff", "oxygen_mask", "penlight"], pos="after")]),
  "T073": dict(gallery=[G("急変時の器具", ["aed", "bvm", "suction", "oxygen_cylinder"], pos="after")]),
  "T074": dict(gallery=[G("処置の器具", ["dressing", "bandage", "scissors", "stretcher"], pos="after")]),
  "T078": dict(gallery=[G("使う器具", ["aed", "bvm"], pos="after")]),
  "T079": dict(gallery=[G("体格", ["body_female_slender", "body_female_average", "body_female_larger", "body_male_slender", "body_male_average", "body_male_larger"], "見た目で体格を判断せず、身長・体重を測って計算します。", pos="after")]),
  "T081": dict(gallery=[G("食事の例", ["regular", "bite_size", "minced", "puree"], pos="after")]),
  "T082": dict(gallery=[G("食事形態・飲み物の例", FOOD, "外観だけで分類しないでください。")]),
  "T083": dict(gallery=[G("飲み物・食事動作", ["thin_spoon", "thick_spoon", "drink", "eat"], pos="after")]),
  "T093": dict(gallery=[G("移動の方法", ["cane_walk", "walker"], pos="after")]),
  "T098": dict(gallery=[G("観察", ["eye"], pos="after")]),
  "T100": dict(gallery=[G("観察・ケア", ["mouth", "brush"], pos="after")]),
}

AGE = {
  "T003": (18, None, "成人が対象です。小児はブレーデンQなど小児用の尺度を使います。"),
  "T023": (18, None, "成人の参考値です。小児は「小児バイタル早見」を使ってください。"),
  "T024": (0, 15, "小児（0〜15歳）の参考値です。"),
  "T036": (5, None, "成人・年長児向け。乳幼児は「小児意識評価参照」を使ってください。"),
  "T069": (16, None, "16歳以上が対象です。妊婦・小児は対象外です。"),
  "T070": (16, None, "成人が対象です。"),
  "T071": (16, None, "成人の参考指標です。小児では基準が異なります。"),
  "T078": (15, None, "成人（思春期以降）の手順です。小児・乳児は手順が異なります。"),
  "T079": (18, None, "成人の判定基準です。小児は成長曲線・肥満度で評価します。"),
  "T080": (65, None, "65歳以上の高齢者が対象です。"),
  "T092": (0, 7, "概ね2か月〜7歳の、言葉で痛みを伝えにくい子どもが対象です。"),
  "T093": (65, None, "65歳以上の高齢者が対象です。"),
  "T099": (0, 4, "乳幼児が対象です。年長児・成人はGCSを使ってください。"),
}

EXTRA = {
  "T003": [G("予防に使う用具", ["heel_protection"], pos="after")],
  "T004": [G("予防に使う用具", ["heel_protection"], pos="after")],
  "T023": [G("対象者", ["person_3", "person_4", "person_5", "person_6"], pos="after")],
  "T024": [G("対象者", ["person_1", "person_2"], pos="after")],
  "T080": [G("対象者", ["person_5", "person_6"], pos="after")],
  "T093": [G("対象者", ["person_5", "person_6", "person_7", "person_8"], pos="after")],
  "T063": [G("移動の状況", ["person_7", "person_8"], pos="after")],
  "T082": [G("経管栄養", ["feeding_tube"], pos="after")],
  "T083": [G("経管栄養", ["feeding_tube"], pos="after")],
}
for k, gs in EXTRA.items():
    ASSIGN.setdefault(k, {}).setdefault("gallery", [])
    ASSIGN[k]["gallery"] = ASSIGN[k]["gallery"] + gs

n = 0
for f in sorted(glob.glob(os.path.join(TOOLS, "T*.json"))):
    t = json.load(open(f, encoding="utf-8"))
    tid = t["id"]
    # 旧 v2 画像は外す
    t["assets"] = [a for a in t.get("assets", []) if not (a.get("publicPath") or "").startswith(("/img/draft/", "/img/v4/"))]
    t["gallery"] = []
    t.pop("ageRange", None)
    t.setdefault("permissions", {})["measureLocal"] = False
    qv = t.get("quickView") or {}
    if qv.get("type") == "visual-grid":  # 旧画像の早見表を戻す
        qv["type"] = "table" if t.get("table") else ("fields" if t.get("fields") else "steps")
        qv["panels"] = [] if qv["type"] != "steps" else [{"label": p} for p in t.get("observationPoints", [])]
    spec = ASSIGN.get(tid, {})
    ids = []
    for g in spec.get("gallery", []): ids += g["assetIds"]
    if "grid" in spec:
        title, gids = spec["grid"]; ids += gids
        num = spec.get("numbered")
        qv.update({"enabled": True, "type": "visual-grid", "panels": [{"label": L((f"{num}{k} " if num else "") + A[i]["jaLabel"]), "assetId": i} for k, i in enumerate(gids, 1)]})
        if spec.get("note"): t["observationPoints"] = [L(spec["note"])] + [p for p in t.get("observationPoints", []) if p.get("ja") != spec["note"]]
    t["gallery"] = spec.get("gallery", [])
    seen = set()
    t["assets"] += [asset(i) for i in ids if not (i in seen or seen.add(i))]
    if spec.get("measure"): t["permissions"]["measureLocal"] = True
    if tid in AGE:
        mn, mx, note = AGE[tid]
        t["ageRange"] = {"note": L(note), **({"min": mn} if mn is not None else {}), **({"max": mx} if mx is not None else {})}
    t["quickView"] = qv
    # 便の形：評価の選択肢（タイプ1〜7）にも同じ stool_1〜7 を使う（早見表と評価で同じ画像）
    t["itemImages"] = {f"type={k}": f"stool_{k}" for k in range(1, 8)} if tid == "T013" else {}
    # 便の型：画像は一般的な形状例。評価の選択肢（原典の型）とは分けて表示する
    if tid == "T013":
        t["limits"] = [L("形だけで病気や原因は判断できない")]
        for a in t["assets"]:
            if a["id"].startswith("stool_"):
                k = a["id"].split("_")[1]; a["caption"] = L(f"タイプ{k} " + A[a["id"]]["jaLabel"])
    json.dump(t, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    open(f, "a").write("\n")
    n += 1
print("v4 assets applied to", n, "tools;", len(ASSIGN), "with images;", len(AGE), "with age range")
