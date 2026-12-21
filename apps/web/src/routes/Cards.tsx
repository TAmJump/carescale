import { Link, useNavigate, useSearchParams } from "react-router";
import { useEffect, useState } from "react";
import { canPdf, canPrint, type Tool } from "@carescale/schema";
import { useContent } from "../lib/content";
import { settings, useSettings } from "../lib/store";
import { Level, Loading, PageHead } from "../components/ui";
import QuickView from "../components/QuickView";
import QR from "../components/QR";

// v1.1 印刷カード。端末に保存するのは選んだツールIDだけ。
// 患者情報・入力値・写真・AI回答はカードに含めない。

export type Size = "card" | "a6" | "a5";
const SIZE_LABEL: Record<Size, string> = { card: "携帯カード 85.6×54mm（A4に2列×4行）", a6: "大きな早見表 A6", a5: "大きな早見表 A5" };
const PUBLIC_ORIGIN = "https://care.115en.com";

function usePrintable() {
  const content = useContent();
  const st = useSettings();
  const tools = content.manifest?.tools ?? [];
  const printable = tools.filter(canPrint);
  const selected = st.cards.map((id) => printable.find((t) => t.id === id)).filter((t): t is Tool => !!t);
  return { content, st, printable, selected };
}

export default function Cards() {
  const { content, st, printable, selected } = usePrintable();
  const nav = useNavigate();
  const [size, setSize] = useState<Size>("card");
  const [mono, setMono] = useState(false);
  if (content.status !== "ready") return <Loading state={content} />;
  const colorBlocked = mono && selected.some((t) => t.printCard?.colorRequired);
  const sizeBlocked = selected.filter((t) => !t.printCard?.paperSizes.includes(size));
  const pdfBlocked = selected.filter((t) => !canPdf(t));
  const go = (path: string) => nav(`${path}?size=${size}&mono=${mono ? 1 : 0}`);

  return (
    <div className="stack">
      <PageHead title="カード作成" back={false} sub="承認済み・印刷許諾済みのツールだけ選べます" />
      {printable.length === 0 ? (
        <div className="empty">印刷できるツールはまだありません。<br />監修と印刷の許諾が済んだものから追加されます。</div>
      ) : (
        <>
          <div className="list">
            {printable.map((t) => {
              const on = st.cards.includes(t.id);
              const i = st.cards.indexOf(t.id);
              return (
                <div key={t.id} className="favrow">
                  <label className="cardpick">
                    <input type="checkbox" checked={on} onChange={() => settings.toggleCard(t.id)} />
                    <span><b>{t.title.ja}</b><small>版 {t.standardEdition ?? t.contentVersion}{t.printCard?.colorRequired ? " ／ カラー必須" : ""}</small></span>
                  </label>
                  {on && (
                    <div className="favctl">
                      <button className="iconbtn" disabled={i === 0} onClick={() => settings.moveCard(t.id, -1)} aria-label="上へ">↑</button>
                      <button className="iconbtn" disabled={i === st.cards.length - 1} onClick={() => settings.moveCard(t.id, 1)} aria-label="下へ">↓</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <section className="card stack-s">
            <h2 className="h3">用紙サイズ</h2>
            <div className="choices" role="radiogroup" aria-label="用紙サイズ">
              {(Object.keys(SIZE_LABEL) as Size[]).map((s) => (
                <button key={s} role="radio" aria-checked={size === s} className={"choice" + (size === s ? " on" : "")} onClick={() => setSize(s)}>{SIZE_LABEL[s]}</button>
              ))}
            </div>
            <h2 className="h3">色</h2>
            <div className="seg seg-2" role="radiogroup" aria-label="色">
              <button role="radio" aria-checked={!mono} className={!mono ? "on" : ""} onClick={() => setMono(false)}>カラー</button>
              <button role="radio" aria-checked={mono} className={mono ? "on" : ""} onClick={() => setMono(true)}>白黒</button>
            </div>
            <p className="small muted">片面印刷です。両面印刷は、正式なカードの内容が決まった段階で対応します。</p>
          </section>

          {colorBlocked && <Level level="alert">カラーが必須のカードがあるため、白黒では作成できません。</Level>}
          {sizeBlocked.length > 0 && <Level level="caution">このサイズに対応していないカード：{sizeBlocked.map((t) => t.title.ja).join("、")}（印刷から除外されます）</Level>}
          {pdfBlocked.length > 0 && <Level level="caution">PDFの配布が許諾されていないカード：{pdfBlocked.map((t) => t.title.ja).join("、")}（紙の印刷のみ）</Level>}

          <div className="row">
            <button className="btn grow" disabled={!selected.length || colorBlocked} onClick={() => go("/cards/preview")}>実寸プレビュー</button>
            <button className="btn btn-primary grow" disabled={!selected.length || colorBlocked} onClick={() => go("/cards/print")}>印刷・PDF保存</button>
          </div>
          <p className="small muted">印刷画面では倍率を「100%（実際のサイズ）」にしてください。余白は「なし」または「最小」を推奨します。</p>
        </>
      )}
      <Link to="/" className="btn btn-ghost">ホームへ戻る</Link>
    </div>
  );
}

export function PrintCard({ tool, size }: { tool: Tool; size: Size }) {
  const today = new Date().toLocaleDateString("ja-JP");
  return (
    <article className={"pcard pcard-" + size}>
      <header>
        <span className="pc-brand">CARE <b>SCALE.</b></span>
        <h3>{tool.title.ja.replace(/^デモ｜/, "")}</h3>
        {tool.status === "demo" && <span className="pc-demo">DEMO</span>}
      </header>
      <div className="pc-body"><QuickView tool={tool} compact /></div>
      <footer>
        <div className="pc-meta">
          <div>版 {tool.standardEdition ?? tool.contentVersion} ／ 確認日 {today}</div>
          <div>出典 {tool.status === "demo" ? "なし（架空データ・実際の評価に使用不可）" : tool.referenceIds.join("、")}</div>
          <div>評価は医療専門職の確認と施設の手順に従ってください。</div>
          <div>© 株式会社GMS{tool.rights.approvalId ? ` ／ 許諾 ${tool.rights.approvalId}` : ""}</div>
        </div>
        <QR url={`${PUBLIC_ORIGIN}/tool/${tool.id}`} size={size === "card" ? "13mm" : "18mm"} label={`${tool.title.ja}の公開ページ`} />
      </footer>
    </article>
  );
}

export function CardSheets({ auto }: { auto?: boolean }) {
  const { content, selected } = usePrintable();
  const [sp] = useSearchParams();
  const size = (["card", "a6", "a5"].includes(sp.get("size") ?? "") ? sp.get("size") : "card") as Size;
  const mono = sp.get("mono") === "1";
  const tools = selected.filter((t) => t.printCard?.paperSizes.includes(size) && !(mono && t.printCard?.colorRequired));
  useEffect(() => {
    if (!auto || content.status !== "ready" || !tools.length) return;
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, [auto, content.status, tools.length]);
  if (content.status !== "ready") return <Loading state={content} />;

  const pages: Tool[][] = [];
  const per = size === "card" ? 8 : 1; // A4 に 2列×4行。空白面は出さない
  for (let i = 0; i < tools.length; i += per) pages.push(tools.slice(i, i + per));

  return (
    <div className={"sheets" + (mono ? " mono" : "")}>
      <style>{`@page { size: ${size === "card" ? "210mm 297mm" : size === "a6" ? "105mm 148mm" : "148mm 210mm"}; margin: 0; }`}</style>
      <div className="no-print stack-s sheets-bar">
        <PageHead title={auto ? "印刷" : "実寸プレビュー"} sub={`${SIZE_LABEL[size]} ／ ${tools.length}面`} />
        {tools.length === 0 ? <div className="empty">印刷できるカードが選ばれていません。</div> : (
          <div className="row">
            <button className="btn btn-primary grow" onClick={() => window.print()}>印刷・PDF保存</button>
            <Link className="btn grow" to="/cards">選び直す</Link>
          </div>
        )}
        <p className="small muted">印刷時の倍率は100%（実際のサイズ）。切り取り線（トンボ）はカードの外側にあります。</p>
      </div>
      {pages.map((pg, i) => (
        <section key={i} className={"sheet sheet-" + size}>
          {pg.map((t) => <div key={t.id} className="slot"><PrintCard tool={t} size={size} /><span className="crop" aria-hidden /></div>)}
        </section>
      ))}
    </div>
  );
}
