import type { Tool } from "@carescale/schema";

/** しくみの説明。早見表のすぐ下に、閉じずに表示する */
export default function Explainer({ tool }: { tool: Tool }) {
  if (!tool.explainer?.length) return null;
  return (
    <section className="card explainer" aria-label="しくみ">
      <div className="qv-head"><b>しくみ</b></div>
      {tool.explainer.map((s, i) => (
        <div key={i} className="explainer-sec">
          <h3>{s.heading.ja}</h3>
          {s.body.map((b, j) => <p key={j}>{b.ja}</p>)}
          {s.table && (
            <div className="tablewrap">
              <table className="qv-table">
                <thead><tr>{s.table.columns.map((c, k) => <th key={k} scope="col">{c.ja}</th>)}</tr></thead>
                <tbody>{s.table.rows.map((r, k) => <tr key={k}>{r.map((c, m) => (m === 0 ? <th key={m} scope="row">{c}</th> : <td key={m}>{c}</td>))}</tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
