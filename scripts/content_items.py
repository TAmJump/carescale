# -*- coding: utf-8 -*-
"""項目ごとのイメージ画像（apps/web/public/img/items/<シートID>-<コマ>.webp）を各ツールの項目に結び付ける。
対応は docs/image-prompts/prompts.json（imageId → tool・key）。
SE指示（第3回）：docs/image-prompts/r3/全素材対応表.csv の「切出済実ファイル」が空欄の素材は登録しない。
「公開不可」の注記があるシートも登録しない（旧画像のファイルは削除せず残す）。glossary の後に実行。"""
import json, glob, os, csv
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
mp = json.load(open(os.path.join(ROOT, "docs", "image-prompts", "prompts.json"), encoding="utf-8"))
ok = set()
for r in csv.DictReader(open(os.path.join(ROOT, "docs", "image-prompts", "r3", "全素材対応表.csv"), encoding="utf-8-sig")):
    if r["区分"] == "評価" and r["切出済実ファイル"] and "公開不可" not in r["注意"]:
        ok.add(f"{r['シート']}-{int(r['コマ'])}")
have = {os.path.basename(f)[:-5] for f in glob.glob(os.path.join(ROOT, "apps", "web", "public", "img", "items", "*.webp"))} & ok
by = {}
for m in mp:
    if m["imageId"] in have: by.setdefault(m["tool"], []).append(m)
n = 0
for f in sorted(glob.glob(os.path.join(ROOT, "content", "tools", "T*.json"))):
    t = json.load(open(f, encoding="utf-8"))
    t["assets"] = [a for a in t["assets"] if not (a.get("publicPath") or "").startswith("/img/items/")]
    t["itemImages"] = {k: v for k, v in (t.get("itemImages") or {}).items() if not v.startswith("item-")}
    for m in by.get(t["id"], []):
        aid = "item-" + m["imageId"]
        label = m["label"]
        t["assets"].append({"id": aid, "kind": "image", "publicPath": f"/img/items/{m['imageId']}.webp", "alt": {"ja": label}, "caption": {"ja": label},
                            "isPhoto": False, "copyright": "独自制作イラスト（sやるゼ！ 医学イラスト再制作）・医療監修前", "approvalId": None, "clinicalReviewed": False, "frameEmbedded": False})
        if m["key"] in t["itemImages"]:  # 共通素材（便のタイプ1〜7など）を優先し、上書きしない
            continue
        t["itemImages"][m["key"]] = aid
        n += 1
    json.dump(t, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=2); open(f, "a").write("\n")
print("item images linked:", n)
