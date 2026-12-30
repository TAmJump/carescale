import { Link, useParams } from "react-router";
import { useMemo, useState } from "react";
import { evaluate, NA, UNKNOWN, type Value, type Values } from "@carescale/core";
import type { Tool } from "@carescale/schema";
import { itemImage } from "@carescale/schema";
import { useTool } from "../lib/content";
import { Level, Loading, PageHead } from "../components/ui";
import NotFound from "./NotFound";

// 入力・結果はこの画面のメモリ上だけで扱う。URL・ストレージ・送信に出さない。

function FieldInput({ f, v, set, tool }: { f: Tool["fields"][number]; v: Value | undefined; set: (v: Value | undefined) => void; tool: Tool }) {
  const img = (k: string) => itemImage(tool, k);
  const special = (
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
      {img(f.id) && <img className="field-img" src={img(f.id)!.publicPath} alt="" />}
      {f.help && <p className="small muted">{f.help.ja}</p>}
      {f.type === "enum" && (() => {
        // 数字だけのような短い選択肢（NRS 0〜10 など）のときだけ格子に並べる。長い文言は縦に1行ずつ。
        const short = f.choices!.every((c) => c.label.ja.length <= 3);
        return (
          <div className={"choices" + (short && f.choices!.length > 6 ? " choices-grid" : "")} role="radiogroup" aria-label={f.label.ja}>
            {f.choices!.map((c) => (
              <button key={String(c.value)} role="radio" aria-checked={v === c.value} className={"choice" + (v === c.value ? " on" : "") + (img(`${f.id}=${c.value}`) ? " choice-img" : "")} onClick={() => set(v === c.value ? undefined : c.value)}>
                {img(`${f.id}=${c.value}`) && <img className="choice-thumb" src={img(`${f.id}=${c.value}`)!.publicPath} alt="" />}
                <span>{c.label.ja}</span>
                {c.score !== undefined && !short && <small>{c.score}点</small>}
              </button>
            ))}
          </div>
        );
      })()}
      {f.type === "boolean" && (
        <div className="choices" role="radiogroup" aria-label={f.label.ja}>
          {[true, false].map((b) => (
            <button key={String(b)} role="radio" aria-checked={v === b} className={"choice" + (v === b ? " on" : "")} onClick={() => set(v === b ? undefined : b)}>{b ? "はい" : "いいえ"}</button>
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
      {(f.unknownAllowed || f.naAllowed) && f.type !== "number" && special}
      {f.type === "number" && f.unknownAllowed && special}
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
          {itemImage(tool, node.id) && <img className="flow-img" src={itemImage(tool, node.id)!.publicPath} alt="" />}
          <p className="q">{node.text.ja}</p>
          <div className="choices">{node.options.map((o, i) => <button key={i} className="choice" onClick={() => setPath([...path, o.next])}>{o.label.ja}</button>)}</div>
        </div>
      )}
      <div className="row">
        {path.length > 1 && <button className="btn" onClick={() => setPath(path.slice(0, -1))}>1つ戻る</button>}
        <button className="btn btn-ghost" onClick={() => setPath([flow.start])}>最初から</button>
      </div>
    </div>
  );
}

export default function Assess() {
  const { id } = useParams();
  const { tool, state } = useTool(id);
  const [values, setValues] = useState<Values>({});
  const result = useMemo(() => (tool ? evaluate(tool, values) : null), [tool, values]);
  if (state.status !== "ready") return <Loading state={state} />;
  if (!tool) return <NotFound />;

  if (tool.type === "FLOW" && tool.flow) {
    return (
      <div className="stack">
        <PageHead title={tool.title.ja} sub="観察フロー" />
        {tool.cautions.map((c, i) => <Level key={i} level="caution">{c.ja}</Level>)}
        <FlowRunner tool={tool} />
      </div>
    );
  }
  if (state.expired) {
    return <div className="stack"><PageHead title={tool.title.ja} /><Level level="alert">コンテンツの有効期限が切れているため、計算機能を停止しています。</Level></div>;
  }

  const labels = (ids: string[]) => ids.map((x) => tool.fields.find((f) => f.id === x)?.label.ja ?? x).join("、");
  return (
    <div className="stack assess">
      <PageHead title={tool.title.ja} sub={tool.type === "CALC" ? "計算" : "評価"} />
      {tool.status === "demo" && <Level level="caution">架空のデモデータです。</Level>}
      {tool.status === "review" && <Level level="caution">確認版（監修前）：結果は原典・施設の基準と照らして確認してください。</Level>}
      {tool.cautions.filter(() => tool.type === "CALC").map((c, i) => <Level key={i} level="caution">{c.ja}</Level>)}
      {tool.fields.filter((f) => !f.showIf || values[f.showIf.fieldId] === f.showIf.equals).map((f) => (
        <FieldInput key={f.id} tool={tool} f={f} v={values[f.id]} set={(v) => setValues((p) => ({ ...p, [f.id]: v }))} />
      ))}

      <div className="result" aria-live="polite">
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
          <div className="result-pending"><b>未入力 {result.missing.length}項目</b><span className="result-missing">（{labels(result.missing)}）</span><br /><small>すべて入力すると結果を表示します。</small></div>
        ) : result?.status === "not_assessable" ? (
          <Level level="caution"><b>評価不能の項目があります</b><br />{labels(result.unassessable)}<br /><small>測定不能・適用不可を0点として扱うことはしません。合計点は表示しません。</small></Level>
        ) : result?.status === "invalid" ? (
          <Level level="alert">{result.errors.join(" / ")}</Level>
        ) : null}
      </div>
      <div className="row">
        <button className="btn" onClick={() => setValues({})}>リセット</button>
        <Link className="btn btn-ghost" to={`/tool/${tool.id}`}>基準に戻る</Link>
      </div>
      <p className="small muted">結果は保存されません。画面を離れると消えます。</p>
    </div>
  );
}
