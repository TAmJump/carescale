import { useState } from "react";
import type { Tool } from "@carescale/schema";
import { AGE_GROUPS, ageGroupOf, isActive, target, useTarget } from "../lib/context";
import { Level } from "./ui";

const SKIN = [{ v: "1", l: "明るい肌色" }, { v: "2", l: "やや明るい肌色" }, { v: "3", l: "やや濃い肌色" }, { v: "4", l: "濃い肌色" }] as const;
const BUILD = [{ v: "slender", l: "やせ型" }, { v: "average", l: "標準体型" }, { v: "larger", l: "大きめの体型" }] as const;

/** 対象年齢の注意（対象選択の年齢と照合） */
export function AgeNotice({ tool }: { tool: Tool }) {
  const t = useTarget();
  const r = tool.ageRange;
  if (!r || t.ageYears === null) return null;
  const out = (r.min !== undefined && t.ageYears < r.min) || (r.max !== undefined && t.ageYears > r.max);
  if (!out) return null;
  return <Level level="caution"><b>選んだ年齢はこの尺度の対象外です。</b> {r.note.ja}</Level>;
}

export default function TargetPicker({ skin, age }: { skin?: boolean; age?: boolean }) {
  const t = useTarget();
  const [open, setOpen] = useState(isActive(t));
  const sexKey = t.sex === "unspecified" ? null : t.sex;
  const g = ageGroupOf(t.ageYears);
  return (
    <section className="card tpick" aria-label="対象を選ぶ">
      <button className="tpick-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <b>対象を選ぶ</b>
        <span className="small muted">{isActive(t) ? summary(t) : "任意・保存しません"}</span>
        <span aria-hidden>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="stack-s">
          <p className="small muted">選んだ内容は保存しません。画面を再読み込みすると消えます。見た目から人種・病気・体型の優劣を推定するものではありません。</p>
          {age !== false && (
            <fieldset className="tpick-f">
              <legend>年齢</legend>
              <div className="tpick-tiles">
                {AGE_GROUPS.map((a) => (
                  <button key={a.id} type="button" className={"tpick-tile" + (g === a.id ? " on" : "")} aria-pressed={g === a.id}
                    onClick={() => target.set({ ageYears: g === a.id ? null : a.rep, ageUnknown: false })}>
                    {sexKey && <img src={`/img/v4/age_${sexKey}_${a.picto}.webp`} alt="" />}
                    <span>{a.label}</span>
                  </button>
                ))}
              </div>
              <div className="row tpick-age">
                <label>年齢を入力
                  <input type="number" inputMode="numeric" min={0} max={101} value={t.ageYears ?? ""} placeholder="—"
                    onChange={(e) => target.set({ ageYears: e.target.value === "" ? null : Math.max(0, Math.min(101, Math.floor(Number(e.target.value)))), ageUnknown: false })} />
                  <span>歳</span>
                </label>
                <button type="button" className={"chip" + (t.ageYears === 101 ? " on" : "")} aria-pressed={t.ageYears === 101} onClick={() => target.set({ ageYears: 101, ageUnknown: false })}>100歳超</button>
                <button type="button" className={"chip" + (t.ageUnknown ? " on" : "")} aria-pressed={t.ageUnknown} onClick={() => target.set({ ageYears: null, ageUnknown: !t.ageUnknown })}>不明</button>
              </div>
              <small className="muted">年齢の区切りは表示用で、医学的な分類ではありません。</small>
            </fieldset>
          )}
          <fieldset className="tpick-f">
            <legend>性別</legend>
            <div className="row">
              {([["female", "女性"], ["male", "男性"], ["unspecified", "指定なし"]] as const).map(([v, l]) => (
                <button key={v} type="button" className={"chip" + (t.sex === v ? " on" : "")} aria-pressed={t.sex === v} onClick={() => target.set({ sex: v })}>{l}</button>
              ))}
            </div>
          </fieldset>
          <fieldset className="tpick-f">
            <legend>体格</legend>
            <div className="tpick-tiles n3">
              {BUILD.map((b) => (
                <button key={b.v} type="button" className={"tpick-tile" + (t.build === b.v ? " on" : "")} aria-pressed={t.build === b.v}
                  onClick={() => target.set({ build: t.build === b.v ? "unspecified" : b.v })}>
                  {sexKey && <img src={`/img/v4/body_${sexKey}_${b.v}.webp`} alt="" />}
                  <span>{b.l}</span>
                </button>
              ))}
            </div>
          </fieldset>
          {skin && (
            <fieldset className="tpick-f">
              <legend>肌の色（参照画像の切り替え）</legend>
              <div className="tpick-tiles n4">
                {SKIN.map((s) => (
                  <button key={s.v} type="button" className={"tpick-tile" + (t.skin === s.v ? " on" : "")} aria-pressed={t.skin === s.v}
                    onClick={() => target.set({ skin: t.skin === s.v ? "unspecified" : s.v })}>
                    <img src={`/img/v4/skin_tone_${s.v}.webp`} alt="" />
                    <span>{s.l}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <button type="button" className="btn" onClick={() => target.reset()}>選択をリセット</button>
        </div>
      )}
    </section>
  );
}

function summary(t: ReturnType<typeof target.get>) {
  const p: string[] = [];
  if (t.ageUnknown) p.push("年齢不明"); else if (t.ageYears !== null) p.push(t.ageYears > 100 ? "100歳超" : `${t.ageYears}歳`);
  if (t.sex !== "unspecified") p.push(t.sex === "female" ? "女性" : "男性");
  if (t.build !== "unspecified") p.push(BUILD.find((b) => b.v === t.build)!.l);
  if (t.skin !== "unspecified") p.push(SKIN.find((s) => s.v === t.skin)!.l);
  return p.join("・");
}
