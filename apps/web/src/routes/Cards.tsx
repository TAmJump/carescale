import { Link, useNavigate, useSearchParams } from "react-router";
import { useEffect, useState } from "react";
import { canPdf, canPrint, paperPrintable, type PaperModel, type Tool, splitTitle } from "@carescale/schema";
import { useContent } from "../lib/content";
import { settings, useSettings } from "../lib/store";
import { printer, usePrinter } from "../lib/printer";
import { Level, Loading, PageHead } from "../components/ui";
import QuickView from "../components/QuickView";
import QR from "../components/QR";

// v1.2 印刷カード。端末に保存するのは「選んだツールID」と「プリンター・位置補正」だけ。
// 患者情報・入力値・写真・AI回答はカードに含めない。

export type Size = "c91" | "c86" | "a6" | "a5";
const SIZE_LABEL: Record<Size, string> = {
  c91: "ポケットカード 91×55mm（国内名刺型・推奨）",
  c86: "ポケットカード 85.6×54mm（カードホルダー向け）",
  a6: "大きな早見表 A6",
  a5: "大きな早見表 A5",
};
const isPocket = (s: Size) => s === "c91" || s === "c86";
const PUBLIC_ORIGIN = "https://care.115en.com";
const WATER = { none: "耐水ではない", "water-resistant": "耐水用紙", laminate: "ラミネートで耐水" } as const;

function usePrintable() {
  const content = useContent();
  const st = useSettings();
  const tools = content.manifest?.tools ?? [];
  const printable = tools.filter(canPrint);
  const selected = st.cards.map((id) => printable.find((t) => t.id === id)).filter((t): t is Tool => !!t);
  return { content, st, printable, selected, papers: content.manifest?.papers ?? [] };
}

const papersFor = (papers: PaperModel[], size: Size, type: "laser" | "inkjet") =>
  papers.filter((p) => (size === "c91" ? p.cardWidthMm === 91 : p.cardWidthMm === 85.6) && p.printerTypes.includes(type));

export default function Cards() {
  const { content, st, printable, selected, papers } = usePrintable();
  const pr = usePrinter();
  const nav = useNavigate();
  const [size, setSize] = useState<Size>("c91");
  const [paperId, setPaperId] = useState("");
  const [mono, setMono] = useState(false);
  if (content.status !== "ready") return <Loading state={content} />;

  const candidates = isPocket(size) ? papersFor(papers, size, pr.type) : [];
  const paper = candidates.find((p) => p.id === paperId) ?? candidates[0];
  const gate = paper ? paperPrintable(paper, !!pr.checked[paper.id]) : { ok: true };
  const sizeKey = isPocket(size) ? "card" : size;
  const colorBlocked = mono && selected.some((t) => t.printCard?.colorRequired);
  const sizeBlocked = selected.filter((t) => !t.printCard?.paperSizes.includes(sizeKey));
  const pdfBlocked = selected.filter((t) => !canPdf(t));
  const off = paper ? pr.offsets[paper.id] ?? { x: 0, y: 0 } : { x: 0, y: 0 };
  const q = (mode?: string) => `?size=${size}&mono=${mono ? 1 : 0}${paper ? `&paper=${paper.id}` : ""}${mode ? `&mode=${mode}` : ""}`;
  const testable = paper && paper.marginLeftMm !== null;

  return (
    <div className="stack">
      <PageHead title="カード作成" back={false} sub="承認済み・印刷許諾済みのツールだけ選べます" />
      {printable.length === 0 ? (
        <div className="empty">印刷できるツールはまだありません。<br />監修と印刷の許諾が済んだものから追加されます。</div>
      ) : (
        <>
          <section className="stack-s">
            <h2 className="h3">1. カードを選ぶ</h2>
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
          </section>

          <section className="card stack-s">
            <h2 className="h3">2. 大きさ</h2>
            <div className="choices" role="radiogroup" aria-label="大きさ">
              {(Object.keys(SIZE_LABEL) as Size[]).map((s) => (
                <button key={s} role="radio" aria-checked={size === s} className={"choice" + (size === s ? " on" : "")} onClick={() => { setSize(s); setPaperId(""); }}>{SIZE_LABEL[s]}</button>
              ))}
            </div>
          </section>

          {isPocket(size) && (
            <>
              <section className="card stack-s">
                <h2 className="h3">3. プリンター</h2>
                <div className="seg seg-2" role="radiogroup" aria-label="プリンター">
                  {(["laser", "inkjet"] as const).map((t) => (
                    <button key={t} role="radio" aria-checked={pr.type === t} className={pr.type === t ? "on" : ""} onClick={() => { printer.setType(t); setPaperId(""); }}>{t === "laser" ? "レーザー" : "インクジェット"}</button>
                  ))}
                </div>
              </section>

              <section className="card stack-s">
                <h2 className="h3">4. 用紙</h2>
                <p className="small muted">持ち歩くなら耐水用紙かラミネートがおすすめです。耐水は防水やアルコール・次亜塩素酸への耐性とは別です。消毒は施設の感染管理の方針に従ってください。</p>
                {candidates.length === 0 && <div className="empty">このプリンターに対応する用紙がありません。</div>}
                <div className="papers" role="radiogroup" aria-label="用紙">
                  {candidates.map((p) => {
                    const on = paper?.id === p.id;
                    const g = paperPrintable(p, !!pr.checked[p.id]);
                    return (
                      <div key={p.id} className={"paper" + (on ? " on" : "")}>
                        <button role="radio" aria-checked={on} className="paper-pick" onClick={() => setPaperId(p.id)}>
                          <b>{p.model}</b>
                          <span>{p.manufacturer !== "—" && `${p.manufacturer} ／ `}{p.cardWidthMm}×{p.cardHeightMm}mm ／ {p.cutType === "precut" ? `${p.rows * p.cols}面（切り込み済み）` : "未カットA4（2列×4行）"} ／ {WATER[p.waterResistance]}{p.thicknessMm ? ` ／ 厚さ${p.thicknessMm}mm` : ""}</span>
                          <span className={"tag " + (g.ok ? "tag-ok" : "tag-wait")}>{p.cutType === "precut" && !p.layoutVerified ? "面付け確認待ち" : g.ok ? "印刷できます" : "試し刷りが必要"}</span>
                        </button>
                        {on && (
                          <div className="paper-detail small">
                            {p.note && <p>{p.note}</p>}
                            <p className="muted">設定：{p.printerSettings}</p>
                            {p.purchaseLinks.length > 0 && (
                              <div className="buy">
                                {p.purchaseLinks.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="btn btn-sm">{l.label} ↗</a>)}
                                <span className="muted">在庫・価格は販売店で確認してください。購入しなくても、お持ちの用紙で印刷できます。</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {paper && testable && (
                <section className="card stack-s">
                  <h2 className="h3">5. 試し刷り・位置の補正</h2>
                  <ol className="small steps">
                    <li>普通紙で「試し刷り」を印刷する（倍率100%・A4縦・余白なし）</li>
                    <li>50mmの線を定規で測り、カードの枠が用紙と合っているか確認する</li>
                    <li>ずれていれば下で補正し、もう一度試し刷りする</li>
                    <li>±0.5mm以内に収まったら、下のチェックを入れる</li>
                  </ol>
                  <div className="offsets">
                    {(["x", "y"] as const).map((ax) => (
                      <label key={ax} className="num">
                        <span>{ax === "x" ? "左右" : "上下"}</span>
                        <input type="number" step={0.1} min={-5} max={5} value={off[ax]} onChange={(e) => printer.setOffset(paper.id, ax, Number(e.target.value))} aria-label={ax === "x" ? "左右の補正（mm）" : "上下の補正（mm）"} />
                        <span>mm</span>
                      </label>
                    ))}
                  </div>
                  <p className="small muted">＋で右・下へ、−で左・上へ動きます。補正はこの端末だけに保存されます。</p>
                  <Link className="btn" to={`/cards/print${q("test")}`}>試し刷り（普通紙）を印刷</Link>
                  {paper.QAStatus === "device" && (
                    <label className="cardpick check">
                      <input type="checkbox" checked={!!pr.checked[paper.id]} onChange={(e) => printer.setChecked(paper.id, e.target.checked)} />
                      <span>試し刷りで、寸法と位置のずれが ±0.5mm 以内であることを確認した</span>
                    </label>
                  )}
                </section>
              )}
            </>
          )}

          <section className="card stack-s">
            <h2 className="h3">{isPocket(size) ? "6" : "3"}. 色</h2>
            <div className="seg seg-2" role="radiogroup" aria-label="色">
              <button role="radio" aria-checked={!mono} className={!mono ? "on" : ""} onClick={() => setMono(false)}>カラー</button>
              <button role="radio" aria-checked={mono} className={mono ? "on" : ""} onClick={() => setMono(true)}>白黒</button>
            </div>
            <p className="small muted">片面印刷です。両面は、用紙メーカーの対応と裏面の位置を試し刷りで確認できてから選べるようにします。</p>
          </section>

          {colorBlocked && <Level level="alert">カラーが必須のカードがあるため、白黒では作成できません。</Level>}
          {sizeBlocked.length > 0 && <Level level="caution">この大きさに対応していないカード：{sizeBlocked.map((t) => t.title.ja).join("、")}（印刷から除外されます）</Level>}
          {pdfBlocked.length > 0 && <Level level="caution">PDFの配布が許諾されていないカード：{pdfBlocked.map((t) => t.title.ja).join("、")}（紙の印刷のみ）</Level>}
          {!gate.ok && <Level level="caution">{gate.reason}</Level>}

          <div className="row">
            <button className="btn grow" disabled={!selected.length || colorBlocked || (isPocket(size) && !paper)} onClick={() => nav(`/cards/preview${q()}`)}>実寸プレビュー</button>
            <button className="btn btn-primary grow" disabled={!selected.length || colorBlocked || !gate.ok || (isPocket(size) && !paper)} onClick={() => nav(`/cards/print${q()}`)}>印刷・PDF保存</button>
          </div>
          <p className="small muted">印刷画面では倍率を「100%（実際のサイズ）」、余白を「なし」にしてください。「用紙に合わせる」は使わないでください。</p>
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
        <span className="pc-brand">s<b>やるゼ！</b></span>
        <h3>{splitTitle(tool.title.ja)[0]}{splitTitle(tool.title.ja)[1] && <small className="pc-formal">{splitTitle(tool.title.ja)[1]}</small>}</h3>
        {tool.status === "demo" && <span className="pc-demo">DEMO</span>}
        {tool.status === "review" && <span className="pc-demo">確認版</span>}
      </header>
      <div className="pc-body"><QuickView tool={tool} compact /></div>
      <footer>
        <div className="pc-meta">
          <div>版 {tool.standardEdition ?? tool.contentVersion} ／ 確認日 {today}</div>
          <div>出典 {tool.status === "demo" ? "なし（架空データ・実際の評価に使用不可）" : tool.ledger?.holder ?? "照合中"}</div>
          <div>評価は医療専門職の確認と施設の手順に従ってください。</div>
          <div>© 株式会社GMS{tool.rights.approvalId ? ` ／ 許諾 ${tool.rights.approvalId}` : ""}</div>
        </div>
        <QR url={`${PUBLIC_ORIGIN}/tool/${tool.id}`} size={isPocket(size) ? "13mm" : "18mm"} label={`${tool.title.ja}の公開ページ`} />
      </footer>
    </article>
  );
}

export function CardSheets({ auto }: { auto?: boolean }) {
  const { content, selected, papers } = usePrintable();
  const pr = usePrinter();
  const [sp] = useSearchParams();
  const size = (["c91", "c86", "a6", "a5"].includes(sp.get("size") ?? "") ? sp.get("size") : "c91") as Size;
  const mono = sp.get("mono") === "1";
  const test = sp.get("mode") === "test";
  const paper = papers.find((p) => p.id === sp.get("paper")) ?? papers.find((p) => p.id === (size === "c86" ? "plain-a4-86" : "plain-a4-91"));
  const sizeKey = isPocket(size) ? "card" : size;
  const tools = selected.filter((t) => t.printCard?.paperSizes.includes(sizeKey) && !(mono && t.printCard?.colorRequired));
  const gate = isPocket(size) && paper ? paperPrintable(paper, !!pr.checked[paper.id]) : { ok: true };
  const blocked = auto && !test && !gate.ok;
  const off = paper ? pr.offsets[paper.id] ?? { x: 0, y: 0 } : { x: 0, y: 0 };

  useEffect(() => {
    if (!auto || blocked || content.status !== "ready" || (!test && !tools.length)) return;
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, [auto, blocked, test, content.status, tools.length]);
  if (content.status !== "ready") return <Loading state={content} />;

  const pocket = isPocket(size) && !!paper && paper.marginLeftMm !== null;
  const per = pocket ? paper!.rows * paper!.cols : 1;
  const pages: Tool[][] = [];
  if (test) pages.push([]);
  else for (let i = 0; i < tools.length; i += per) pages.push(tools.slice(i, i + per)); // 空白面は出さない

  const slotStyle = (i: number) => {
    const p = paper!;
    const col = i % p.cols, row = Math.floor(i / p.cols);
    return { left: `${p.marginLeftMm! + col * p.pitchXMm! + off.x}mm`, top: `${p.marginTopMm! + row * p.pitchYMm! + off.y}mm`, width: `${p.cardWidthMm}mm`, height: `${p.cardHeightMm}mm` };
  };
  const pageSize = pocket ? `${paper!.sheetWidthMm}mm ${paper!.sheetHeightMm}mm` : size === "a6" ? "105mm 148mm" : "148mm 210mm";

  return (
    <div className={"sheets" + (mono ? " mono" : "")}>
      <style>{`@page { size: ${pageSize}; margin: 0; }`}</style>
      <div className="no-print stack-s sheets-bar">
        <PageHead title={test ? "試し刷り" : auto ? "印刷" : "実寸プレビュー"} sub={`${SIZE_LABEL[size]}${pocket ? ` ／ ${paper!.model}` : ""}${test ? "" : ` ／ ${tools.length}面`}`} />
        {blocked ? <Level level="caution">{gate.reason}</Level> : !test && tools.length === 0 ? <div className="empty">印刷できるカードが選ばれていません。</div> : (
          <div className="row">
            <button className="btn btn-primary grow" onClick={() => window.print()}>{test ? "試し刷りを印刷" : "印刷・PDF保存"}</button>
            <Link className="btn grow" to="/cards">戻る</Link>
          </div>
        )}
        <p className="small muted">倍率は100%（実際のサイズ）、余白なし。{pocket && (off.x || off.y) ? `位置補正 左右${off.x}mm・上下${off.y}mm を反映しています。` : ""}</p>
      </div>
      {!blocked && pages.map((pg, i) => (
        pocket ? (
          <section key={i} className="sheet sheet-abs" style={{ width: `${paper!.sheetWidthMm}mm`, height: `${paper!.sheetHeightMm}mm` }}>
            {test ? (
              <>
                {Array.from({ length: per }, (_, k) => <div key={k} className="slot slot-test" style={slotStyle(k)}><span>{k + 1}</span></div>)}
                <div className="ruler ruler-h" style={{ left: "20mm", top: "12mm" }}><span>50mm</span></div>
                <div className="ruler ruler-v" style={{ left: "6mm", top: "60mm" }}><span>50mm</span></div>
                <div className="test-note">sやるゼ！ 試し刷り ／ {paper!.model} ／ {paper!.cardWidthMm}×{paper!.cardHeightMm}mm ／ 補正 左右{off.x}mm・上下{off.y}mm ／ 倍率100%で印刷し、線の長さと枠の位置を確認</div>
              </>
            ) : pg.map((t, k) => (
              <div key={t.id} className="slot" style={slotStyle(k)}>
                <PrintCard tool={t} size={size} />
                {paper!.cutType === "uncut" && <span className="crop" aria-hidden />}
              </div>
            ))}
          </section>
        ) : (
          <section key={i} className={"sheet sheet-" + size}>
            {pg.map((t) => <div key={t.id} className="slot"><PrintCard tool={t} size={size} /></div>)}
          </section>
        )
      ))}
    </div>
  );
}
