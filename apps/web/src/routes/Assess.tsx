import { Link, useParams, Navigate } from "react-router";
import { useMemo, useState } from "react";
import { evaluate, isActive, NA, UNKNOWN, type Value, type Values } from "@carescale/core";
import type { Tool } from "@carescale/schema";
import { itemImage } from "@carescale/schema";
import { useTool } from "../lib/content";
import { Level, Loading, PageHead, StatusNote } from "../components/ui";
import NotFound from "./NotFound";

// 入力・結果はこの画面のメモリ上だけで扱う。URL・ストレージ・送信に出さない。
// UI刷新（SE指示）：複数の質問は1問ずつ、選択肢は画像＋名称＋選択状態を一体のカードに、
// 結果は下に固定せず最後に表示（固定するのは小さな操作バーだけ）。

type Field = Tool["fields"][number];

/** 便の形のように「見比べて選ぶ」選択肢は格子のカード、文章の選択肢は横長のカード */
function isVisualField(tool: Tool, f: Field) {
  const imgs = (f.choices ?? []).filter((c) => itemImage(tool, `${f.id}=${c.value}`)).length;
  return tool.type === "VISUAL" && imgs === (f.choices?.length ?? -1);
}

function FieldInput({ tool, f, v, set }: { tool: Tool; f: Field; v: Value | undefined; set: (v: Value | undefined) => void }) {
  const img = (k: string) => itemImage(tool, k);
  const special = (f.unknownAllowed || f.naAllowed) && (
    <div className="special">
      {f.unknownAllowed && <button className={"chip" + (v === UNKNOWN ? " on" : "")} aria-pressed={v === UNKNOWN} onClick={() => set(v === UNKNOWN ? undefined : UNKNOWN)}>測定不能</button>}
      {f.naAllowed && <button className={"chip" + (v === NA ? " on" : "")} aria-pressed={v === NA} onClick={() => set(v === NA ? undefined : NA)}>適用不可</button>}
    </div>
  );
  return (
    <fieldset className="field">
      <legend>
        {f.label.ja}{f.required && <span className="req" aria-label="必須">*</span>}
        {v === undefined && <span className="unset">未評価</span>}
      </legend>
      {img(f.id) && <span className="framecrop field-img"><img src={img(f.id)!.publicPath} alt="" /></span>}
      {f.help && <p className="small muted">{f.help.ja}</p>}
      {f.type === "enum" && (() => {
        const short = f.choices!.every((c) => c.label.ja.length <= 3);
        const visual = isVisualField(tool, f);
        const cls = visual ? "opts opts-visual" : short && f.choices!.length > 6 ? "choices choices-grid" : "opts";
        return (
          <div className={cls} role="radiogroup" aria-label={f.label.ja}>
            {f.choices!.map((c) => {
              const on = v === c.value;
              const im = img(`${f.id}=${c.value}`);
              if (short && !visual && f.choices!.length > 6) {
                return <button key={String(c.value)} role="radio" aria-checked={on} className={"choice" + (on ? " on" : "")} onClick={() => set(on ? undefined : c.value)}><span>{c.label.ja}</span></button>;
              }
              return (
                <button key={String(c.value)} role="radio" aria-checked={on} className={"opt" + (on ? " on" : "") + (im ? " has-img" : "")} onClick={() => set(on ? undefined : c.value)}>
                  {im && <span className="opt-img"><img src={im.publicPath} alt="" /></span>}
                  <span className="opt-text">
                    <b>{c.label.ja}</b>
                    {c.description && <small>{c.description.ja}</small>}
                  </span>
                  {c.score !== undefined && !visual && !c.label.ja.startsWith(String(c.score)) && <small className="opt-score">{c.score}点</small>}
                  <span className="opt-check" aria-hidden>{on ? "✓" : ""}</span>
                </button>
              );
            })}
          </div>
        );
      })()}
      {f.type === "boolean" && (
        <div className="opts" role="radiogroup" aria-label={f.label.ja}>
          {[true, false].map((b) => (
            <button key={String(b)} role="radio" aria-checked={v === b} className={"opt" + (v === b ? " on" : "")} onClick={() => set(v === b ? undefined : b)}>
              <span className="opt-text"><b>{b ? "はい" : "いいえ"}</b></span><span className="opt-check" aria-hidden>{v === b ? "✓" : ""}</span>
            </button>
          ))}
        </div>
      )}
      {f.type === "number" && (
        <label className="num">
          <input
            type="number" inputMode="decimal" min={f.min} max={f.max} step={f.step ?? "any"}
            value={typeof v === "number" ? v : ""} autoComplete="off"
            onChange={(e) => set(e.target.value === "" ? undefined : Number(e.target.value))}
            aria-label={f.label.ja}
          />
          <span>{f.unit}</span>
        </label>
      )}
      {special}
    </fieldset>
  );
}

function FlowRunner({ tool }: { tool: Tool }) {
  const flow = tool.flow!;
  const [path, setPath] = useState<string[]>([flow.start]);
  const node = flow.nodes.find((n) => n.id === path[path.length - 1])!;
  return (
    <div className="stack">
      <ol className="flowpath">{path.slice(0, -1).map((id, i) => <li key={i}>{flow.nodes.find((n) => n.id === id)?.text.ja}</li>)}</ol>
      {node.end ? (
        <Level level={node.end.level}><b>{node.end.message.ja}</b></Level>
      ) : (
        <div className="card">
          {itemImage(tool, node.id) && <span className="framecrop flow-img"><img src={itemImage(tool, node.id)!.publicPath} alt="" /></span>}
          <p className="q">{node.text.ja}</p>
          <div className="opts">{node.options.map((o, i) => (
            <button key={i} className="opt" onClick={() => setPath([...path, o.next])}><span className="opt-text"><b>{o.label.ja}</b></span><span className="opt-check" aria-hidden>›</span></button>
          ))}</div>
        </div>
      )}
      <div className="actionbar">
        {path.length > 1 ? <button className="btn" onClick={() => setPath(path.slice(0, -1))}>1つ戻る</button> : <span />}
        <button className="btn btn-ghost" onClick={() => setPath([flow.start])}>最初から</button>
      </div>
    </div>
  );
}

export default function Assess() {
  const { id } = useParams();
  const { tool, state } = useTool(id);
  const [values, setValues] = useState<Values>({});
  const [step, setStep] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const result = useMemo(() => (tool ? evaluate(tool, values) : null), [tool, values]);
  if (state.status !== "ready") return <Loading state={state} />;
  if (!tool) return <NotFound />;
  // 入力項目のない早見表・図のツールは評価画面を持たない（直接URLで来たら基準画面へ）
  if (tool.fields.length === 0 && tool.type !== "FLOW") return <Navigate to={`/tool/${tool.id}`} replace />;

  if (tool.type === "FLOW" && tool.flow) {
    return (
      <div className="stack">
        <PageHead title={tool.title.ja} sub="観察フロー" />
        <StatusNote tool={tool} />
        {tool.cautions.map((c, i) => <Level key={i} level="caution">{c.ja}</Level>)}
        <FlowRunner tool={tool} />
      </div>
    );
  }
  if (state.expired) {
    return <div className="stack"><PageHead title={tool.title.ja} /><Level level="alert">コンテンツの有効期限が切れているため、計算機能を停止しています。</Level></div>;
  }

  const active = tool.fields.filter((f) => isActive(f, values));
  // 選択式の質問が2問以上なら1問ずつ。計算（数値入力）や1問だけのものは1画面
  const stepper = active.length >= 2 && active.every((f) => f.type !== "number");
  const cur = Math.min(step, active.length - 1);
  const labels = (ids: string[]) => ids.map((x) => tool.fields.find((f) => f.id === x)?.label.ja ?? x).join("、");
  const setV = (fid: string, v: Value | undefined) => setValues((p) => ({ ...p, [fid]: v }));
  const answered = active.filter((f) => values[f.id] !== undefined).length;

  const resultCard = (
    <section className="result-card" aria-live="polite">
      {result?.status === "ok" ? (
        <Level level={result.level}>
          <div className="result-main">
            {result.score !== undefined && <span className="big">{result.score}<small>点</small></span>}
            {result.value !== undefined && <span className="big">{result.value}<small>{result.unit}</small></span>}
            {result.label && <b>{result.label}</b>}
          </div>
          {result.note && <p className="small">{result.note}</p>}
          {result.extras && <dl className="dl result-extras">{result.extras.map((x) => [<dt key={x.label}>{x.label}</dt>, <dd key={x.label + "v"}>{x.value}</dd>])}</dl>}
        </Level>
      ) : result?.status === "incomplete" ? (
        <p className="result-pending"><b>未入力 {result.missing.length}項目</b>：{labels(result.missing)}<br /><small>すべて入力すると結果を表示します。</small></p>
      ) : result?.status === "not_assessable" ? (
        <Level level="caution"><b>評価不能の項目があります</b><br />{labels(result.unassessable)}<br /><small>測定不能・適用不可を0点として扱うことはしません。合計点は表示しません。</small></Level>
      ) : result?.status === "invalid" ? (
        <Level level="alert">{result.errors.join(" / ")}</Level>
      ) : null}
      <p className="small muted">結果は保存されません。画面を離れると消えます。</p>
    </section>
  );

  return (
    <div className="stack assess">
      <PageHead title={tool.title.ja} sub={tool.type === "CALC" ? "計算" : "評価"} />
      <StatusNote tool={tool} text="監修前の内容です。結果は原典・施設の基準と照らして確認してください。" />
      {tool.cautions.filter(() => tool.type === "CALC").map((c, i) => <Level key={i} level="caution">{c.ja}</Level>)}

      {stepper && !showResult ? (
        <>
          <div className="progress" aria-label={`${cur + 1} / ${active.length} 問目`}>
            <span className="progress-txt">{cur + 1} / {active.length}</span>
            <div className="progress-bar">{active.map((f, i) => <i key={f.id} className={values[f.id] !== undefined ? "done" : i === cur ? "cur" : ""} />)}</div>
          </div>
          <FieldInput key={active[cur].id} tool={tool} f={active[cur]} v={values[active[cur].id]} set={(v) => setV(active[cur].id, v)} />
          <div className="actionbar">
            <button className="btn" disabled={cur === 0} onClick={() => setStep(cur - 1)}>戻る</button>
            <span className="actionbar-state">{answered} / {active.length} 回答</span>
            {cur < active.length - 1
              ? <button className="btn btn-primary" onClick={() => setStep(cur + 1)}>次へ</button>
              : <button className="btn btn-primary" onClick={() => setShowResult(true)}>結果を見る</button>}
          </div>
        </>
      ) : (
        <>
          {stepper && (
            <div className="answers card">
              <b>回答の一覧</b>
              <ul>{active.map((f, i) => {
                const v = values[f.id];
                const c = f.choices?.find((x) => x.value === v);
                return <li key={f.id}><button className="linkbtn" onClick={() => { setStep(i); setShowResult(false); }}>{f.label.ja}</button><span>{v === undefined ? "未評価" : v === UNKNOWN ? "測定不能" : v === NA ? "適用不可" : c?.label.ja ?? String(v)}</span></li>;
              })}</ul>
            </div>
          )}
          {!stepper && active.map((f) => <FieldInput key={f.id} tool={tool} f={f} v={values[f.id]} set={(v) => setV(f.id, v)} />)}
          {resultCard}
          <div className="row">
            <button className="btn" onClick={() => { setValues({}); setStep(0); setShowResult(false); }}>リセット</button>
            {stepper && <button className="btn" onClick={() => setShowResult(false)}>質問に戻る</button>}
            <Link className="btn btn-ghost" to={`/tool/${tool.id}`}>基準に戻る</Link>
          </div>
        </>
      )}
    </div>
  );
}
