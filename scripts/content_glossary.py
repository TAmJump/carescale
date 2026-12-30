# -*- coding: utf-8 -*-
"""略語に正式名称を（）で付ける。content_v1 → v4 → v5 の後に実行（何度実行しても同じ結果になる）。
ルール：
- タイトルに出てくる略語は、タイトルに正式名称を付ける
- 本文（概要・表・項目・選択肢・観察ポイント・注意）では、そのツールで最初に出てくる所だけに付ける（タイトルで説明済みなら付けない）
- 「日本語名（略語）」の形は「日本語名（略語：正式名称）」にする
"""
import json, glob, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = {
 # 尺度・評価法
 "DESIGN-R": "Depth・Exudate・Size・Inflammation/Infection・Granulation・Necrotic tissue＋Rating：褥瘡状態評価スケール",
 "NPIAP": "National Pressure Injury Advisory Panel：米国褥瘡諮問委員会",
 "DTI": "Deep Tissue Injury：深部損傷褥瘡",
 "ISTAP": "International Skin Tear Advisory Panel：国際スキン-テア諮問委員会",
 "IAD": "Incontinence-Associated Dermatitis：失禁関連皮膚炎",
 "GLOBIAD": "Ghent Global IAD Categorisation Tool：IADの国際分類",
 "OHスケール": "大浦・堀田スケール",
 "JCS": "Japan Coma Scale：ジャパン・コーマ・スケール",
 "GCS": "Glasgow Coma Scale：グラスゴー・コーマ・スケール",
 "AVPU": "Alert・Voice・Pain・Unresponsive",
 "ACVPU": "Alert・Confusion・Voice・Pain・Unresponsive",
 "BE-FAST": "Balance・Eyes・Face・Arm・Speech・Time",
 "FAST": "Face・Arm・Speech・Time",
 "NIHSS": "National Institutes of Health Stroke Scale：米国国立衛生研究所 脳卒中スケール",
 "NEWS2": "National Early Warning Score 2：早期警告スコア第2版",
 "MEWS": "Modified Early Warning Score：修正早期警告スコア",
 "ABCDE": "Airway・Breathing・Circulation・Dysfunction of CNS・Exposure：気道・呼吸・循環・中枢神経・全身",
 "BLS": "Basic Life Support：一次救命処置",
 "AED": "Automated External Defibrillator：自動体外式除細動器",
 "JTAS": "Japan Triage and Acuity Scale：緊急度判定支援システム",
 "JRC": "Japan Resuscitation Council：日本蘇生協議会",
 "PALS": "Pediatric Advanced Life Support：小児二次救命処置",
 "MMT": "Manual Muscle Testing：徒手筋力テスト",
 "ROM": "Range of Motion：関節可動域",
 "IADL": "Instrumental Activities of Daily Living：手段的日常生活動作",
 "ADL": "Activities of Daily Living：日常生活動作",
 "FRI-5": "Fall Risk Index-5：転倒スコア",
 "TUG": "Timed Up and Go test",
 "BMI": "Body Mass Index：体格指数",
 "MNA-SF": "Mini Nutritional Assessment-Short Form：簡易栄養状態評価表",
 "MNA": "Mini Nutritional Assessment：簡易栄養状態評価表",
 "NRS": "Numerical Rating Scale：数値評価スケール",
 "VAS": "Visual Analogue Scale：視覚的評価スケール",
 "HDS-R": "Hasegawa's Dementia Scale-Revised：改訂長谷川式簡易知能評価スケール",
 "MMSE": "Mini-Mental State Examination：ミニメンタルステート検査",
 "CAM": "Confusion Assessment Method：せん妄評価法",
 "4AT": "4 'A's Test：Alertness・AMT4・Attention・Acute change",
 "AMT4": "Abbreviated Mental Test 4：簡易認知テスト4項目",
 "RASS": "Richmond Agitation-Sedation Scale：リッチモンド興奮・鎮静スケール",
 "FLACC": "Face・Legs・Activity・Cry・Consolability",
 "J-CHS": "Japanese version of the Cardiovascular Health Study criteria：日本版フレイル基準",
 "OHAT-J": "Oral Health Assessment Tool 日本語版：口腔アセスメント票",
 "ACP": "Advance Care Planning：人生会議",
 "CRT": "Capillary Refill Time：毛細血管再充満時間",
 "SpO2": "経皮的動脈血酸素飽和度",
 "COPD": "Chronic Obstructive Pulmonary Disease：慢性閉塞性肺疾患",
 "QTc": "心拍数で補正したQT間隔",
 # 検査
 "WBC": "White Blood Cell：白血球数", "RBC": "Red Blood Cell：赤血球数", "Hb": "Hemoglobin：ヘモグロビン", "Ht": "Hematocrit：ヘマトクリット",
 "MCV": "Mean Corpuscular Volume：平均赤血球容積", "MCHC": "Mean Corpuscular Hemoglobin Concentration：平均赤血球ヘモグロビン濃度",
 "MCH": "Mean Corpuscular Hemoglobin：平均赤血球ヘモグロビン量", "PLT": "Platelet：血小板数", "Ret": "Reticulocyte：網赤血球",
 "CRP": "C-Reactive Protein：C反応性たんぱく", "BUN": "Blood Urea Nitrogen：尿素窒素", "Cre": "Creatinine：クレアチニン", "UA": "Uric Acid：尿酸",
 "eGFR": "estimated Glomerular Filtration Rate：推算糸球体濾過量", "AST": "Aspartate Aminotransferase：アスパラギン酸アミノトランスフェラーゼ", "ALT": "Alanine Aminotransferase：アラニンアミノトランスフェラーゼ",
 "γ-GT": "γ-Glutamyl Transferase：ガンマ・グルタミルトランスフェラーゼ", "ALP": "Alkaline Phosphatase：アルカリホスファターゼ", "LD": "Lactate Dehydrogenase：乳酸脱水素酵素",
 "IFCC": "International Federation of Clinical Chemistry：国際臨床化学連合", "HbA1c": "Hemoglobin A1c：糖化ヘモグロビン",
 "NGSP": "National Glycohemoglobin Standardization Program：国際標準値", "PT-INR": "Prothrombin Time-International Normalized Ratio：プロトロンビン時間の国際標準比",
 "APTT": "Activated Partial Thromboplastin Time：活性化部分トロンボプラスチン時間", "PT": "Prothrombin Time：プロトロンビン時間",
 "EDTA": "Ethylenediaminetetraacetic acid：エチレンジアミン四酢酸", "JCCLS": "Japanese Committee for Clinical Laboratory Standards：日本臨床検査標準協議会",
 "TC": "Total Cholesterol：総コレステロール", "TG": "Triglyceride：中性脂肪", "HDL": "High-Density Lipoprotein：善玉コレステロール", "LDL": "Low-Density Lipoprotein：悪玉コレステロール",
 "CK": "Creatine Kinase：クレアチンキナーゼ", "AMY": "Amylase：アミラーゼ", "ChE": "Cholinesterase：コリンエステラーゼ",
 "IgG": "Immunoglobulin G：免疫グロブリンG", "IgA": "Immunoglobulin A：免疫グロブリンA", "IgM": "Immunoglobulin M：免疫グロブリンM",
 "FFP": "Fresh Frozen Plasma：新鮮凍結血漿", "ISO": "International Organization for Standardization：国際標準化機構", "WHO": "World Health Organization：世界保健機関",
 "RCP": "Royal College of Physicians：英国王立内科医協会",
}
G["DESIGN-R 2020"] = G["DESIGN-R"]
KEYS = sorted(G, key=len, reverse=True)  # 長い略語から（BE-FAST を FAST より先に、MCHC を MCH より先に）
RX = re.compile(r"(?<![A-Za-z0-9\-γ])(" + "|".join(re.escape(k) for k in KEYS) + r")(?![A-Za-z0-9\-])")

def split(v):  # "English：日本語" → (English, 日本語)。英語がない（日本語だけ）のときは (None, 日本語)
    if "：" in v: a, b = v.split("：", 1); return a, b
    return (None, v) if re.search(r"[ぁ-んァ-ヶ一-龠]", v) else (v, None)

def annotate(text, seen):
    """1回の走査で置き換える（挿入した正式名称の中はもう見ない）"""
    if not text: return text
    # 既に付けた正式名称（「（…：…）」の中や、正式名称の英語部分）の中にある略語は見ない
    prot = []
    for k in KEYS:
        for v in (G[k],):
            for mm in re.finditer(re.escape(v), text): prot.append((mm.start(), mm.end()))
    def rep(m):
        k = m.group(1); s0, e0 = m.start(), m.end()
        if any(a <= s0 < b for a, b in prot): return k
        before, after = text[s0-1:s0], text[e0:e0+1]
        if k in seen or after == "：":  # 説明済み／既に「略語：…」
            seen.add(k); return k
        en, ja = split(G[k])
        if before == "（" and after == "）":  # 日本語名（略語）→ 日本語名（略語：English）
            seen.add(k); return k + "：" + (en or ja)
        if after == "（":
            seen.add(k); return k
        seen.add(k)
        return k + "（" + "：".join(x for x in (en, ja) if x) + "）"
    return RX.sub(rep, text)

n = 0
for f in sorted(glob.glob(os.path.join(ROOT, "content", "tools", "T*.json"))):
    t = json.load(open(f, encoding="utf-8"))
    seen = set()
    t["title"]["ja"] = annotate(t["title"]["ja"], seen)
    def A(o):
        if isinstance(o, dict) and "ja" in o: o["ja"] = annotate(o["ja"], seen)
    A(t.get("summary"))
    tb = t.get("table")
    if tb:
        for c in tb["columns"]: A(c)
        tb["rows"] = [[annotate(c, seen) if isinstance(c, str) else c for c in r] for r in tb["rows"]]
        A(tb.get("population")); A(tb.get("note"))
    for fld in t.get("fields", []):
        A(fld.get("label")); A(fld.get("help"))
        for c in fld.get("choices") or []: A(c.get("label"))
    for p in t.get("observationPoints", []): A(p)
    for p in t.get("cautions", []): A(p)
    for p in t.get("limits", []) or []: A(p)
    for nd in (t.get("flow") or {}).get("nodes", []):
        A(nd.get("text"))
        if nd.get("end"): A(nd["end"].get("message"))
        for o in nd.get("options", []): A(o.get("label"))
    json.dump(t, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=2); open(f, "a").write("\n")
    n += 1
print("glossary applied to", n, "tools")
