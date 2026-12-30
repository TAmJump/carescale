# -*- coding: utf-8 -*-
"""追加ツール（T101〜T104）：生化学の追加項目、血液型の分類、輸血の適合。content_v4.py の後に実行。"""
import json, os, copy
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOLS = os.path.join(ROOT, "content", "tools")
base = json.load(open(os.path.join(TOOLS, "T046.json"), encoding="utf-8"))
def L(s): return {"ja": s}
def tbl(cols, rows, population=None, note=None):
    t = {"columns": [L(c) for c in cols], "rows": rows}
    if population: t["population"] = L(population)
    if note: t["note"] = L(note)
    return t
FAC = "基準値・参考値は施設・検査法・測定条件で異なります。所属施設の基準を優先してください。"
NEW = {
 "T101": dict(slug="biochem-more", title="生化学の追加項目", aliases=["脂質", "コレステロール", "中性脂肪", "CK", "アミラーゼ", "鉄", "免疫グロブリン", "補体"],
   summary="脂質・筋肉や膵臓の酵素・鉄・免疫グロブリンなどの参考範囲",
   table=tbl(["項目", "男性", "女性", "単位"], [
     ["総コレステロール（TC）", "142〜248", "142〜248", "mg/dL"], ["中性脂肪（TG）", "40〜234", "30〜117", "mg/dL"],
     ["HDLコレステロール", "38〜90", "48〜103", "mg/dL"], ["LDLコレステロール", "65〜163", "65〜163", "mg/dL"],
     ["クレアチンキナーゼ（CK）", "59〜248", "41〜153", "U/L"], ["アミラーゼ（AMY）", "44〜132", "44〜132", "U/L"],
     ["コリンエステラーゼ（ChE）", "240〜486", "201〜421", "U/L"], ["血清鉄（Fe）", "40〜188", "40〜188", "μg/dL"],
     ["免疫グロブリンG（IgG）", "861〜1747", "861〜1747", "mg/dL"], ["免疫グロブリンA（IgA）", "93〜393", "93〜393", "mg/dL"],
     ["免疫グロブリンM（IgM）", "33〜183", "50〜269", "mg/dL"], ["補体C3", "73〜138", "73〜138", "mg/dL"], ["補体C4", "11〜31", "11〜31", "mg/dL"]],
     population="日本人成人（JCCLS 共用基準範囲）", note="脂質の値は、動脈硬化の予防のための「診断基準・管理目標値」とは別のものです。" + FAC)),
 "T102": dict(slug="blood-type", title="血液型の分類（ABO式・Rh式）", aliases=["血液型", "ABO", "Rh", "亜型", "ボンベイ", "不規則抗体"],
   summary="ABO式×RhD（8通り）と、まれな型・ABO以外の血液型の早見表",
   table=tbl(["分類", "内容", "日本人の割合（目安）"], [
     ["A型", "赤血球にA抗原、血漿に抗B抗体", "約40%"], ["O型", "A・B抗原なし、血漿に抗A・抗B抗体", "約30%"],
     ["B型", "赤血球にB抗原、血漿に抗A抗体", "約20%"], ["AB型", "A・B抗原あり、抗A・抗B抗体なし", "約10%"],
     ["RhD陽性（＋）", "赤血球にD抗原がある", "約99.5%"], ["RhD陰性（−）", "D抗原がない。ABOと組み合わせて8通り（O−・O＋・A−・A＋・B−・B＋・AB−・AB＋）", "約0.5%"],
     ["ABO亜型", "A2・A3・Ax・Am、B3・Bx など。抗原が弱く、型の判定が難しいことがある", "まれ"],
     ["cis-AB型", "A・Bの遺伝子が同じ染色体にある。親子の血液型が通常の組み合わせにならないことがある", "まれ"],
     ["ボンベイ型（Oh）", "H抗原がない。O型を含む通常の血液は輸血できず、同じボンベイ型のみ", "極めてまれ"],
     ["weak D・partial D", "D抗原が弱い・一部が欠けている。輸血・妊娠時の扱いは検査結果と施設の手順による", "まれ"],
     ["ABO・Rh以外の血液型", "Kell・Duffy・Kidd・Diego・MNS など。輸血・妊娠で不規則抗体ができることがある", "Di(a＋)は日本人に約10%"]],
     note="輸血の前には、血液型検査・不規則抗体スクリーニング・交差適合試験を行います。表だけで輸血の可否を決めないでください。")),
 "T103": dict(slug="rbc-compatibility", title="赤血球輸血の適合（ABO式・RhD）", aliases=["輸血", "適合", "赤血球製剤", "RBC", "異型適合"],
   summary="受血者の血液型ごとに、輸血できる赤血球製剤の血液型（○）を示す早見表",
   table=tbl(["受血者＼製剤", "O−", "O＋", "A−", "A＋", "B−", "B＋", "AB−", "AB＋"], [
     ["O−", "○", "×", "×", "×", "×", "×", "×", "×"], ["O＋", "○", "○", "×", "×", "×", "×", "×", "×"],
     ["A−", "○", "×", "○", "×", "×", "×", "×", "×"], ["A＋", "○", "○", "○", "○", "×", "×", "×", "×"],
     ["B−", "○", "×", "×", "×", "○", "×", "×", "×"], ["B＋", "○", "○", "×", "×", "○", "○", "×", "×"],
     ["AB−", "○", "×", "○", "×", "○", "×", "○", "×"], ["AB＋", "○", "○", "○", "○", "○", "○", "○", "○"]],
     note="原則はABO・RhDとも同じ型（同型）を輸血します。○は異型でも輸血できる組み合わせで、緊急時など医師の判断と施設の手順によります。O−は全ての型に、AB＋は全ての型から受けられます。交差適合試験を必ず行ってください。")),
 "T104": dict(slug="plasma-compatibility", title="血漿・血小板輸血の適合（ABO式）", aliases=["輸血", "血漿", "FFP", "新鮮凍結血漿", "血小板", "PC"],
   summary="受血者の血液型ごとに、輸血できる血漿製剤の血液型（○）。赤血球とは向きが逆",
   table=tbl(["受血者＼製剤", "O型", "A型", "B型", "AB型"], [
     ["O型", "○", "○", "○", "○"], ["A型", "×", "○", "×", "○"], ["B型", "×", "×", "○", "○"], ["AB型", "×", "×", "×", "○"]],
     note="血漿は赤血球と逆で、AB型の血漿が全ての型に輸血できます。RhDは血漿では原則問題になりません。血小板は原則ABO同型。RhD陰性の方、特に妊娠の可能性のある方にはRhD陰性の製剤が望ましい（施設の手順に従う）。")),
}
def sec(h, body, table=None):
    d = {"heading": L(h), "body": [L(x) for x in body]}
    if table: d["table"] = table
    return d
ABO_TABLE = tbl(["受ける人", "血漿にある抗体", "受けられる赤血球"], [
    ["O型", "抗A・抗B", "O型だけ"], ["A型", "抗B", "A型・O型"], ["B型", "抗A", "B型・O型"], ["AB型", "なし", "全ての型"]])
S_BASIC = sec("抗原と抗体", [
    "赤血球の表面にあるのが「抗原」（目印）、血漿の中にあるのが「抗体」（その目印を攻撃するもの）。",
    "受ける人の血漿に、入ってくる赤血球の抗原を攻撃する抗体があると、赤血球が壊される（溶血性の輸血副作用）。命に関わる。"])
S_RBC = sec("赤血球輸血の考え方", [
    "受ける人の「抗体」が、入れる赤血球の「抗原」を攻撃しないかで決まる。",
    "O型の赤血球にはA抗原もB抗原もないので、誰の抗体にも攻撃されない。全ての型に輸血できる。",
    "AB型の人は抗Aも抗Bも持っていないので、全ての型の赤血球を受けられる。"], ABO_TABLE)
S_PLASMA = sec("血漿輸血は向きが逆", [
    "血漿製剤では、入れる側の「抗体」が、受ける人の赤血球の「抗原」を攻撃する。",
    "抗体を持たないAB型の血漿は全ての型に輸血できる。抗A・抗Bを持つO型の血漿はO型の人だけ。"])
S_RH = sec("RhDは少し違う", [
    "RhD陰性の人は、もともとは抗D抗体を持っていない。",
    "陽性の血液が入ったり、陽性の赤ちゃんを妊娠したりすると抗D抗体ができ、2回目以降に強く攻撃するようになる。だから陰性の人には陰性の血液を使う。陽性の人は陰性の血液も受けられる。"])
S_BOMBAY = sec("ボンベイ型が特別な理由", [
    "誰でも持っているH抗原（A・B抗原の土台）がなく、H抗原への抗体を持っている。",
    "O型の赤血球にもH抗原があるため、O型も含めて普通の血液を全て攻撃する。同じボンベイ型の血液しか輸血できない。"])
EXPLAIN = {"T102": [S_BASIC, S_RBC, S_PLASMA, S_RH, S_BOMBAY], "T103": [S_BASIC, S_RBC, S_RH], "T104": [S_BASIC, S_PLASMA, sec("血小板", ["血小板製剤も原則はABO同型。RhD陰性の方、特に妊娠の可能性のある方には、抗D抗体ができないようRhD陰性の製剤が望ましい（施設の手順に従う）。"])]}

for tid, d in NEW.items():
    t = copy.deepcopy(base)
    t.update({"id": tid, "slug": d["slug"], "title": L(d["title"]), "summary": L(d["summary"]), "aliases": d["aliases"],
              "table": d["table"], "type": "TABLE", "category": "lab", "roles": ["nurse", "ems"], "assets": [], "gallery": [],
              "observationPoints": [], "cautions": [L(FAC)] if tid == "T101" else [], "fields": [], "formula": {"kind": "none", "validated": False}, "testCases": []})
    t["title"].setdefault("en", d["title"])
    t["quickView"] = {**t["quickView"], "type": "table", "panels": []}
    t["ledger"] = {**t.get("ledger", {}), "holder": "JCCLS／日本赤十字社 輸血情報／施設の輸血手順" if tid != "T101" else "JCCLS", "status": "原典・権利未確認", "links": [], "action": "原典・版の照合と監修"}
    t["referenceIds"] = []; t["quickView"]["referenceIds"] = []
    t.pop("ageRange", None)
    t["explainer"] = EXPLAIN.get(tid, [])
    json.dump(t, open(os.path.join(TOOLS, f"{tid}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("added", list(NEW))
