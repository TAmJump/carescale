import { Link, useParams } from "react-router";
import { useState } from "react";
import { CATEGORY_LABEL, ROLE_LABEL, type Tool, itemImage } from "@carescale/schema";
import { useTool } from "../lib/content";
import { FLAGS } from "../lib/flags";
import { FavButton, Level, Loading, PageHead } from "../components/ui";
import QuickView from "../components/QuickView";
import Gallery from "../components/Gallery";
import Explainer from "../components/Explainer";
import TargetPicker, { AgeNotice } from "../components/TargetPicker";
import { canPrint } from "@carescale/schema";
import { settings, useSettings } from "../lib/store";
import NotFound from "./NotFound";

export function AssetFigure({ a, onOpen }: { a: Tool["assets"][number]; onOpen?: () => void }) {
  if (!a.publicPath) {
    return <div className="ph">{a.alt.ja}<br /><small>（図は未収録）</small></div>;
  }
  if (a.kind === "audio") {
    return (
      <figure className="fig">
        <audio controls preload="none" src={a.publicPath} aria-label={a.alt.ja} />
        {a.caption && <figcaption>{a.caption.ja}</figcaption>}
      </figure>
    );
  }
  return (
    <figure className="fig">
      <button className="fig-btn" onClick={onOpen} aria-label={`${a.alt.ja}を拡大`}>
        <img src={a.publicPath} alt={a.alt.ja} loading="lazy" />
      </button>
      <figcaption><span className="tag">{a.isPhoto ? "実写" : "模式図"}</span>{a.caption?.ja}</figcaption>
    </figure>
  );
}

export function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  return (
    <div className="lightbox" role="dialog" aria-label={alt} onClick={onClose}>
      <img src={src} alt={alt} />
      <button className="iconbtn" aria-label="閉じる">×</button>
    </div>
  );
}

export default function ToolPage() {
  const { id } = useParams();
  const { tool, state } = useTool(id);
  const [zoom, setZoom] = useState<Tool["assets"][number] | null>(null);
  const [details, setDetails] = useState(false);
  const st = useSettings();
  if (state.status !== "ready") return <Loading state={state} />;
  if (!tool) return <NotFound />;
  const refs = state.manifest!.references.filter((r) => tool.referenceIds.includes(r.id));
  const images = tool.assets.filter((a) => a.kind !== "audio");
  const audios = tool.assets.filter((a) => a.kind === "audio");
  const hasInput = tool.fields.length > 0 || tool.type === "FLOW";

  return (
    <div className="stack tool">
      <PageHead
        title={tool.title.ja}
        sub={`${CATEGORY_LABEL[tool.category].ja} · ${tool.roles.map((r) => ROLE_LABEL[r]).join("・")}向け · 版 ${tool.standardEdition ?? tool.contentVersion}`}
        right={<FavButton id={tool.id} />}
      />
      {tool.status === "demo" && <Level level="caution">架空のデモデータです。実際の評価には使用できません。</Level>}
      {tool.status === "review" && <Level level="caution">確認版：医療監修・利用許諾の手続き前の内容です。原典・施設の基準と照らして使ってください。</Level>}
      {itemImage(tool, "hero") && (
        <figure className="tool-hero"><img src={itemImage(tool, "hero")!.publicPath} alt={itemImage(tool, "hero")!.alt.ja} /></figure>
      )}
      {(tool.ageRange || tool.gallery.some((g) => g.skinFilter)) && <TargetPicker skin={tool.gallery.some((g) => g.skinFilter)} />}
      <AgeNotice tool={tool} />
      <Gallery tool={tool} position="first" />

      <section className="qv card" aria-label="早見表">
        <div className="qv-head">
          <b>早見表</b>
          <Link to={`/tool/${tool.id}/quick`} className="qv-full">全画面で見る</Link>
        </div>
        <QuickView tool={tool} />
        {tool.quickView?.type === "placeholder" && <p className="small muted">正式な図版は承認後に収録します。※画面イメージで、分類基準の表示例ではありません。</p>}
        <p className="qv-meta">
          版 {tool.standardEdition ?? tool.contentVersion} ／ 出典 {refs.length ? refs.map((r) => r.title.split("｜")[0]).filter((x, i, a) => a.indexOf(x) === i).join("、") : tool.status === "demo" ? "なし（架空データ）" : "照合中"} ／ 監修 {tool.clinicalReview.status === "approved" ? tool.clinicalReview.reviewedAt : "未監修"}
          {tool.target && <> ／ 対象 {tool.target.ja}</>}
        </p>
      </section>
      <Explainer tool={tool} />
      {tool.cautions.map((c, i) => <Level key={i} level="caution">{c.ja}</Level>)}
      <Gallery tool={tool} position="after" />

      <div className="qv-actions">
        <button className="btn" aria-expanded={details} onClick={() => setDetails((v) => !v)}>{details ? "詳しい基準を閉じる" : "詳しい基準"}</button>
        {hasInput && (
          <Link className={"btn btn-primary" + (state.expired && tool.type !== "FLOW" ? " disabled" : "")} to={`/tool/${tool.id}/assess`} aria-disabled={state.expired}>
            {tool.type === "FLOW" ? "観察フロー" : tool.type === "CALC" ? "計算する" : "評価する"}
          </Link>
        )}
        {FLAGS.camera_local && tool.permissions.cameraLocal && <Link className="btn" to={`/tool/${tool.id}/compare`}>写真を比較</Link>}
        {FLAGS.camera_local && tool.permissions.measureLocal && <Link className="btn" to={`/tool/${tool.id}/measure`}>大きさを測る（試作）</Link>}
        {canPrint(tool) && (
          <button className={"btn" + (st.cards.includes(tool.id) ? " btn-on" : "")} aria-pressed={st.cards.includes(tool.id)} onClick={() => settings.toggleCard(tool.id)}>
            {st.cards.includes(tool.id) ? "カードに追加済み" : "カードに追加"}
          </button>
        )}
      </div>

      {details && <div className="tool-grid">
        <div className="stack">
          <p className="lead">{tool.summary.ja}</p>

          {images.filter((a) => !tool.gallery.some((g) => g.assetIds.includes(a.id)) && !tool.quickView?.panels.some((p) => p.assetId === a.id)).length > 0 && (
            <div className={"figs figs-" + Math.min(images.length, 3)}>
              {images.filter((a) => !tool.gallery.some((g) => g.assetIds.includes(a.id)) && !tool.quickView?.panels.some((p) => p.assetId === a.id)).map((a) => <AssetFigure key={a.id} a={a} onOpen={() => setZoom(a)} />)}
            </div>
          )}
          {audios.map((a) => <AssetFigure key={a.id} a={a} />)}
          {tool.type === "AUDIO" && audios.length === 0 && <div className="ph">承認済み音源の表示領域<br /><small>（音源は未収録）</small></div>}

          {tool.table && tool.quickView?.type !== "table" && (
            <div className="card">
              <div className="tablewrap">
                <table>
                  <thead><tr>{tool.table.columns.map((c, i) => <th key={i} scope="col">{c.ja}</th>)}</tr></thead>
                  <tbody>{tool.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>)}</tr>)}</tbody>
                </table>
              </div>
              {tool.table.population && <small className="muted">対象：{tool.table.population.ja}</small>}
              {tool.table.note && <p className="small">{tool.table.note.ja}</p>}
            </div>
          )}

          {tool.observationPoints.length > 0 && (
            <div className="card">
              <h2 className="h3">観察点・比較基準</h2>
              <ul>{tool.observationPoints.map((p, i) => <li key={i}>{p.ja}</li>)}</ul>
            </div>
          )}
          {(tool.target || tool.exclusions) && (
            <dl className="card dl">
              {tool.target && <><dt>対象</dt><dd>{tool.target.ja}</dd></>}
              {tool.exclusions && <><dt>対象外</dt><dd>{tool.exclusions.ja}</dd></>}
            </dl>
          )}
          {tool.limits.length > 0 && (
            <Level level="info"><b>このツールで判断できないこと</b><ul>{tool.limits.map((l, i) => <li key={i}>{l.ja}</li>)}</ul></Level>
          )}
        </div>

        <div className="stack actions">
          <Link className="btn btn-ghost" to={`/tool/${tool.id}/assist`}>AI支援（検証中）</Link>

          <details className="card">
            <summary>根拠資料・版・監修</summary>
            <dl className="dl small">
              <dt>コンテンツ版</dt><dd>{tool.contentVersion}</dd>
              <dt>基準の版</dt><dd>{tool.standardEdition ?? "—"}</dd>
              <dt>医療監修</dt><dd>{tool.clinicalReview.status === "approved" ? `承認済（${tool.clinicalReview.reviewedAt}）` : "未監修"}</dd>
              <dt>利用許諾</dt><dd>{tool.rights.status === "approved" ? `確認済（${tool.rights.approvalId}）` : tool.rights.status === "not_required" ? "不要（自社作成）" : "確認中"}</dd>
            </dl>
            {refs.length > 0 ? (
              <ul className="small">{refs.map((r) => <li key={r.id}>{r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a> : r.title}{r.edition && `（${r.edition}）`}</li>)}</ul>
            ) : <p className="small muted">参照元：{tool.status === "demo" ? "なし（架空データ）" : "—"}</p>}
          </details>
          <p className="small muted">このツールは観察情報の参照を補助するものです。医療専門職の評価や施設の手順に代わるものではありません。</p>
        </div>
      </div>}
      {zoom?.publicPath && <Lightbox src={zoom.publicPath} alt={zoom.alt.ja} onClose={() => setZoom(null)} />}
    </div>
  );
}
