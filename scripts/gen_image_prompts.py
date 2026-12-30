# -*- coding: utf-8 -*-
"""全ツールの「一つ一つの項目」に1枚ずつイメージ画像を作るための GPT 用プロンプトを生成する。
- 1プロンプト＝1シート（4列×2行の8コマ）。コマの順番＝画像ID の順番（左上から右へ、上段→下段）
- 既に v4 素材で画像があるもの（便の形状・尿の色・体位の早見表）は除く
- 数字だけの選択肢（NRS の 0〜10、「3点」など）は絵にできないので、その項目全体で1枚にする
出力：docs/image-prompts/prompts.txt（コピー用）・prompts.json（画像ID と項目の対応。取り込み用）
"""
import json, glob, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from collections import OrderedDict

def clean(s): return re.sub(r"\s+", " ", s).strip()

LOOK = {  # その項目が「外観を観察するもの」か
    "skin", "excretion"}
LOOK_IDS = {"T012", "T034", "T039", "T075", "T076", "T100", "T026"}

def style(t):
    if t["category"] in LOOK or t["id"] in LOOK_IDS:
        return ("外観の観察例", "医学教育用の精密なイラスト。実際に職員の目に映る外観（表面）を、自然な色・輪郭・質感・凹凸で描く。実写の写真風にはしない。断面図にしない。必要以上の血液・グロテスクな表現はしない。全コマ同じ距離・角度・照明・縮尺。")
    if t["category"] == "lab" and t["type"] == "TABLE":
        return ("検査・概念のアイコン", "その検査で調べるもの（血球・臓器・成分・試験管・器具など）を表す、現代的な統一線画アイコン。濃いチャコール（#20252C）の線にコーラルピンク（#F05B87）の差し色。数値・グラフ・文字は描かない。")
    return ("人物・動作・器具のピクトグラム", "現代的な統一線画ピクトグラム。濃いチャコール（#20252C）の線にコーラルピンク（#F05B87）の差し色。人物は顔の表情を簡略化し、ほのぼの・かわいい・アニメ調にしない。器具は実物の形が分かる程度に正確に。")

COMMON = ("【共通ルール】白背景（#FFFFFF）。4列×2行で8コマを等間隔に並べた、横長（縦横比 2:1）の1枚の画像。"
          "各コマは正方形で、コーラルピンク（#F05B87）の細い四角枠（角は軽い丸み）で囲み、枠の内側も外側も白。円形の枠・ピンクの塗りつぶし・装飾は禁止。"
          "画像の中に文字・数字・記号・ラベル・吹き出しを一切入れない（名前はアプリ側で画像の下に表示する）。"
          "コマ同士が重ならず、枠の中に絵が丸ごと収まり見切れないこと。医療・介護・救急の現場用の資料として、正確さを優先する。")

items_all = []
for f in sorted(glob.glob(os.path.join(ROOT, "content", "tools", "T*.json"))):
    t = json.load(open(f, encoding="utf-8"))
    tid, title = t["id"], clean(t["title"]["ja"])
    have = {p.get("assetId") for p in (t.get("quickView") or {}).get("panels", []) if p.get("assetId")}
    its = [dict(kind="hero", key="hero", label=f"{title} を使う場面（代表イメージ）", desc=f"「{clean(t['summary']['ja'])}」場面を1コマで表す代表イメージ")]
    for fld in t.get("fields", []):
        fl = clean(fld["label"]["ja"])
        ch = fld.get("choices") or []
        if fld["type"] == "number":
            its.append(dict(kind="field", key=fld["id"], label=fl, desc=f"「{fl}」を測る・確認する様子（器具や測る部位が分かるように）"))
        elif not ch or all(re.fullmatch(r"[0-9０-９+\-−]+点?", clean(c["label"]["ja"])) for c in ch):
            its.append(dict(kind="field", key=fld["id"], label=fl, desc=f"「{fl}」を評価している様子"))
        else:
            for c in ch:
                cl = clean(c["label"]["ja"])
                its.append(dict(kind="choice", key=f"{fld['id']}={c['value']}", label=f"{fl}：{cl}", desc=f"「{fl}」が「{cl}」の状態"))
    tb = t.get("table")
    if tb:
        cols = [clean(c["ja"]) for c in tb["columns"]]
        for i, r in enumerate(tb["rows"]):
            detail = "、".join(f"{cols[j]}：{clean(str(v))}" for j, v in enumerate(r[1:], 1) if j < len(cols) and str(v).strip())
            its.append(dict(kind="row", key=f"row{i}", label=clean(str(r[0])), desc=f"「{clean(str(r[0]))}」（{detail}）を表すイメージ"))
    fl = t.get("flow")
    if fl:
        for n in fl["nodes"]:
            if n.get("end"): continue
            q = clean(n["text"]["ja"])
            its.append(dict(kind="step", key=n["id"], label=q, desc=f"次の確認をしている様子：{q}"))
    if not tb and not t.get("fields") and not fl:
        for i, p in enumerate(t.get("observationPoints", [])):
            q = clean(p["ja"])
            its.append(dict(kind="point", key=f"point{i}", label=q, desc=f"観察ポイント：{q}"))
    # 既に v4 画像がある早見表（便の形状・尿の色・体位）の選択肢・行は除く
    if have and t["quickView"]["type"] == "visual-grid":
        its = [x for x in its if x["kind"] == "hero"]
    st = style(t)
    for x in its: x.update(tool=tid, title=title, style=st)
    items_all.append((t, its))

sheets = []; mapping = []
for t, its in items_all:
    for s0 in range(0, len(its), 8):
        chunk = its[s0:s0 + 8]
        sid = f"{t['id']}-S{s0 // 8 + 1}"
        for k, x in enumerate(chunk, 1):
            x["imageId"] = f"{sid}-{k}"; mapping.append({k2: v for k2, v in x.items() if k2 != "style"})
        sheets.append((sid, t, chunk))

lines = ["sやるゼ！ イメージ画像 GPT用プロンプト（全ツール）",
         f"シート数 {len(sheets)}（1シート＝最大8コマ）／画像 {len(mapping)} 枚",
         "使い方：下の「--- シートID ---」から次の「---」の前までを1回ずつ ChatGPT（画像生成）に貼り付ける。",
         "できた画像のファイル名はシートID（例：T001-S1.png）にして、まとめて送ってください。コマはこちらで切り分けて各項目に入れます。",
         "8コマに満たないシートも、指定したコマ数だけを左上から並べ、残りは空白（白）で4列×2行の配置を保つ。", ""]
for sid, t, chunk in sheets:
    st = chunk[0]["style"]
    lines += [f"--- {sid} ｜ {chunk[0]['title']} ---",
              f"「sやるゼ！」（看護・介護・救急の評価基準アプリ）用の画像を1枚作ってください。テーマ：{chunk[0]['title']}。",
              COMMON, f"【表現】{st[0]}：{st[1]}",
              f"【コマの内容】左上から右へ、上段→下段の順に{len(chunk)}コマ："]
    lines += [f"{k}. {x['desc']}" for k, x in enumerate(chunk, 1)]
    if len(chunk) < 8: lines.append(f"（{len(chunk)+1}〜8コマ目は空白の白いコマ。枠も描かない）")
    lines.append("")
out = os.path.join(ROOT, "docs", "image-prompts")
open(os.path.join(out, "prompts.txt"), "w", encoding="utf-8-sig").write("\n".join(lines))
json.dump(mapping, open(os.path.join(out, "prompts.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
from collections import Counter
print(len(sheets), "sheets,", len(mapping), "images", Counter(m["kind"] for m in mapping))
