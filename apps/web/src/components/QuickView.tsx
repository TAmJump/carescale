import type { Tool } from "@carescale/schema";
import { itemImage } from "@carescale/schema";

// 早見表（v1.1）。入力なしで「パッと見て、比べる」ための表示。
// compact=true は印刷カード用（文字・余白を詰める）。

function TableQV({ tool, compact }: { tool: Tool; compact?: boolean }) {
  const t = tool.table!;
  return (
    <div className="tablewrap">
    <table className={"qv-table" + (compact ? " compact" : "")}>
      <thead><tr>{t.columns.map((c, i) => <th key={i} scope="col">{c.ja}</th>)}</tr></thead>
      <tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{itemImage(tool, `row${i}`) && <img className="row-thumb" src={itemImage(tool, `row${i}`)!.publicPath} alt="" />}{c}</th> : <td key={j}>{c}</td>))}</tr>)}</tbody>
    </table>
    </div>
  );
}

function ScaleQV({ tool }: { tool: Tool }) {
  const f = tool.fields[0];
  const bands = tool.formula.kind === "sum" || tool.formula.kind === "named" ? tool.formula.bands : [];
  if (!f?.choices) return null;
  return (
    <div className="qv-scale">
      <div className="qv-scale-row">
        {f.choices.map((c) => {
          const v = typeof c.score === "number" ? c.score : Number(c.value);
          const b = bands.find((x) => (x.min === undefined || v >= x.min) && (x.max === undefined || v <= x.max));
          return <div key={String(c.value)} className={"qv-scale-cell lv-" + (b?.level ?? "info")}><b>{c.label.ja}</b></div>;
        })}
      </div>
      {bands.length > 0 && (
        <ul className="qv-bands">
          {bands.map((b, i) => <li key={i} className={"lv-" + b.level}><span className="mk" aria-hidden>{b.level === "alert" ? "！" : b.level === "caution" ? "△" : "i"}</span>{b.min ?? ""}{b.max !== undefined ? `〜${b.max}` : "〜"}：{b.label.ja}</li>)}
        </ul>
      )}
    </div>
  );
}

export default function QuickView({ tool, compact }: { tool: Tool; compact?: boolean }) {
  const qv = tool.quickView;
  const assets = Object.fromEntries(tool.assets.map((a) => [a.id, a]));
  const type = qv?.enabled ? qv.type : tool.table ? "table" : "none";

  if (type === "table" && tool.table) return <TableQV tool={tool} compact={compact} />;
  if (type === "fields") {
    const bands = tool.formula.kind === "sum" || tool.formula.kind === "named" ? tool.formula.bands : [];
    return (
      <div className="qv-fields">
        {compact && tool.fields.length > 3 && <p className="qv-more">項目が多いため一部を表示。全項目は右下のQRコードから</p>}
        {tool.fields.map((f) => (
          <div key={f.id} className="qv-field">
            <b>{f.label.ja}{f.showIf ? "（該当時）" : ""}</b>
            {f.choices ? (
              <ul>{f.choices.map((c) => <li key={String(c.value)} className={itemImage(tool, `${f.id}=${c.value}`) ? "has-thumb" : undefined}>{itemImage(tool, `${f.id}=${c.value}`) && <img className="li-thumb" src={itemImage(tool, `${f.id}=${c.value}`)!.publicPath} alt="" />}{c.label.ja}{c.score !== undefined && !c.label.ja.startsWith(String(c.score)) && !c.label.ja.startsWith("+" + c.score) ? `（${c.score}点）` : ""}</li>)}</ul>
            ) : <span className="muted">{f.unit ?? ""}</span>}
          </div>
        ))}
        {bands.length > 0 && (
          <ul className="qv-bands">
            {bands.map((b, i) => <li key={i} className={"lv-" + b.level}><span className="mk" aria-hidden>{b.level === "alert" ? "！" : b.level === "caution" ? "△" : "i"}</span>{b.label.ja}</li>)}
          </ul>
        )}
        {tool.observationPoints.length > 0 && <ul className="qv-obs">{tool.observationPoints.map((p, i) => <li key={i}>{p.ja}</li>)}</ul>}
      </div>
    );
  }
  if (type === "flow" && tool.flow) {
    const qs = tool.flow.nodes.filter((n) => !n.end);
    return (
      <ol className="qv-steps qv-flow">
        {qs.map((n) => <li key={n.id} className={itemImage(tool, n.id) ? "has-thumb" : undefined}>{itemImage(tool, n.id) && <img className="li-thumb" src={itemImage(tool, n.id)!.publicPath} alt="" />}<span>{n.text.ja}</span></li>)}
      </ol>
    );
  }
  if (type === "scale") return <ScaleQV tool={tool} />;
  if (type === "steps" && qv) {
    return (
      <ol className="qv-steps">
        {qv.panels.map((p, i) => <li key={i}><b>{p.label.ja}</b>{p.note && <span>{p.note.ja}</span>}</li>)}
        {qv.panels.length === 0 && tool.observationPoints.map((p, i) => <li key={i}><span>{p.ja}</span></li>)}
      </ol>
    );
  }
  if ((type === "visual-grid" || type === "placeholder") && qv) {
    return (
      <div className={"qv-grid n" + Math.min(qv.panels.length, 8)}>
        {qv.panels.map((p, i) => {
          const a = p.assetId ? assets[p.assetId] : undefined;
          return (
            <figure key={i} className="qv-cell">
              {a?.publicPath ? <img src={a.publicPath} alt={a.alt.ja} className={a.frameEmbedded === false ? "framed" : undefined} /> : <div className="qv-ph">図版欄</div>}
              <figcaption>{p.label.ja}</figcaption>
            </figure>
          );
        })}
      </div>
    );
  }
  // 早見表の定義がないツール：選択肢の一覧で代用
  const f = tool.fields.find((x) => x.type === "enum");
  if (f?.choices) {
    return (
      <ul className="qv-steps">
        {f.choices.map((c) => <li key={String(c.value)}><b>{c.label.ja}</b>{c.score !== undefined && <span>{c.score}点</span>}</li>)}
      </ul>
    );
  }
  return <p className="small muted">{tool.summary.ja}</p>;
}
