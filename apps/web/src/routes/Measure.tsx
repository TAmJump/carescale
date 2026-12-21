import { Link, useParams } from "react-router";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { measureWound, type Pt } from "@carescale/core";
import { useTool } from "../lib/content";
import { checkQuality, loadFile, QUALITY_TEXT, wipeCanvas, type QualityFlag } from "../lib/media";
import { Level, Loading, PageHead } from "../components/ui";
import NotFound from "./NotFound";

// v4.0 カメラ計測（試作）：校正マーカーの四隅＋利用者が確認した輪郭から、長径・直交短径・面積を推定する。
// すべて端末内。画像・座標・結果は保存も送信もしない。深さは扱わない。
const IDLE_MS = 10 * 60 * 1000;
const CORNERS = ["左上", "右上", "右下", "左下"];
type Mode = "marker" | "outline";

export default function Measure() {
  const { id } = useParams();
  const { tool, state } = useTool(id);
  const [agreed, setAgreed] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [flags, setFlags] = useState<QualityFlag[]>([]);
  const [marker, setMarker] = useState<Pt[]>([]);
  const [outline, setOutline] = useState<Pt[]>([]);
  const [mode, setMode] = useState<Mode>("marker");
  const [mm, setMm] = useState({ w: 50, h: 50 });
  const [reviewed, setReviewed] = useState(false);
  const [err, setErr] = useState("");
  const urlRef = useRef<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const discard = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current); urlRef.current = null;
    wipeCanvas(canvasRef.current); canvasRef.current = null;
    if (fileRef.current) fileRef.current.value = "";
    setUrl(null); setMarker([]); setOutline([]); setReviewed(false); setMode("marker"); setFlags([]);
  }, []);
  useEffect(() => () => discard(), [discard]);
  useEffect(() => {
    if (!url) return;
    let t = setTimeout(discard, IDLE_MS);
    const bump = () => { clearTimeout(t); t = setTimeout(discard, IDLE_MS); };
    const vis = () => { if (document.hidden) discard(); };
    window.addEventListener("pointerdown", bump); document.addEventListener("visibilitychange", vis);
    return () => { clearTimeout(t); window.removeEventListener("pointerdown", bump); document.removeEventListener("visibilitychange", vis); };
  }, [url, discard]);

  if (state.status !== "ready") return <Loading state={state} />;
  if (!tool || !tool.permissions.measureLocal) return <NotFound />;

  const onFile = async (f?: File) => {
    if (!f) return;
    setErr("");
    try {
      discard();
      const { blob, canvas } = await loadFile(f);
      canvasRef.current = canvas;
      setFlags(checkQuality(canvas));
      const u = URL.createObjectURL(blob); urlRef.current = u;
      setSize({ w: canvas.width, h: canvas.height }); setUrl(u);
    } catch {
      setErr("画像を読み込めませんでした。別の画像を選んでください。");
    }
  };

  const tap = (e: MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current; if (!svg) return;
    const r = svg.getBoundingClientRect();
    const p = { x: ((e.clientX - r.left) / r.width) * size.w, y: ((e.clientY - r.top) / r.height) * size.h };
    setReviewed(false);
    if (mode === "marker") {
      if (marker.length < 4) { const m = [...marker, p]; setMarker(m); if (m.length === 4) setMode("outline"); }
    } else setOutline((o) => [...o, p]);
  };
  const undo = () => { setReviewed(false); if (mode === "outline" && outline.length) setOutline(outline.slice(0, -1)); else { setMode("marker"); setMarker(marker.slice(0, -1)); } };

  const res = marker.length === 4 && outline.length >= 3 ? measureWound({ markerPx: marker, markerMm: mm, outlinePx: outline, boundaryReviewed: reviewed }) : null;
  const sw = Math.max(size.w, size.h) / 250;

  return (
    <div className="stack measure">
      <PageHead title="大きさを測る（試作）" sub={tool.title.ja} />
      <Level level="caution">
        <b>推定・要確認。</b>校正マーカーと、あなたが確認した輪郭から平面上の大きさを推定します。曲面・深さ・ポケットは測れません。
        記録には定規などの実測を使い、施設の手順に従ってください。画像も結果も保存しません。
      </Level>

      {!agreed ? (
        <div className="card stack-s">
          <h2 className="h3">撮影の前に</h2>
          <ul className="small">
            <li>施設のルールと必要な同意を確認してください。</li>
            <li>顔・氏名・名札・リストバンド・書類が写らないようにしてください。</li>
            <li>寸法が分かる基準マーカー（例：50mm四方のシール・定規付きスケール）を、測る部分と同じ平面に置き、真上から撮影してください。</li>
            <li>アプリはカメラロールに保存しませんが、端末のカメラ・写真アプリにコピーが残る場合があります。</li>
          </ul>
          <button className="btn btn-primary" onClick={() => setAgreed(true)}>確認した</button>
          <Link className="btn" to={`/tool/${tool.id}`}>撮影せずに戻る</Link>
        </div>
      ) : !url ? (
        <div className="card stack-s">
          <label className="btn btn-primary">撮影・画像を選ぶ
            <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {err && <Level level="alert">{err}</Level>}
        </div>
      ) : (
        <>
          <div className="card stack-s">
            <div className="row measure-mm">
              <span className="small"><b>基準マーカーの実寸</b></span>
              <label>横 <input type="number" min={5} max={300} value={mm.w} onChange={(e) => { setMm({ ...mm, w: Number(e.target.value) }); setReviewed(false); }} /> mm</label>
              <label>縦 <input type="number" min={5} max={300} value={mm.h} onChange={(e) => { setMm({ ...mm, h: Number(e.target.value) }); setReviewed(false); }} /> mm</label>
            </div>
            <p className="measure-step" aria-live="polite">
              {mode === "marker"
                ? `① 基準マーカーの「${CORNERS[marker.length] ?? ""}」をタップ（${marker.length}/4）`
                : `② 測る部分の輪郭に沿って、周りをタップ（${outline.length}点）。3点以上`}
            </p>
            {flags.length > 0 && <Level level="caution">{flags.map((f) => QUALITY_TEXT[f]).join(" ")}</Level>}
          </div>
          <div className="measure-stage">
            <img src={url} alt="測定用の画像（保存されません）" draggable={false} />
            <svg ref={svgRef} viewBox={`0 0 ${size.w} ${size.h}`} onClick={tap} role="img" aria-label="タップして点を置く">
              {marker.length > 1 && <polygon points={marker.map((p) => `${p.x},${p.y}`).join(" ")} fill="rgba(47,95,125,.15)" stroke="#2f5f7d" strokeWidth={sw * 0.6} />}
              {marker.map((p, i) => <g key={"m" + i}><circle cx={p.x} cy={p.y} r={sw * 2} fill="#2f5f7d" /><text x={p.x + sw * 3} y={p.y - sw * 3} fontSize={sw * 6} fill="#2f5f7d" fontWeight={700}>{i + 1}</text></g>)}
              {outline.length > 1 && <polygon points={outline.map((p) => `${p.x},${p.y}`).join(" ")} fill="rgba(183,45,95,.15)" stroke="#B72D5F" strokeWidth={sw * 0.6} />}
              {outline.map((p, i) => <circle key={"o" + i} cx={p.x} cy={p.y} r={sw * 1.6} fill="#B72D5F" />)}
            </svg>
          </div>
          <div className="row">
            <button className="btn" onClick={undo} disabled={!marker.length}>一つ戻す</button>
            <button className="btn" onClick={() => { setMarker([]); setOutline([]); setMode("marker"); setReviewed(false); }}>点をやり直す</button>
            <button className="btn btn-danger" onClick={discard}>画像を破棄</button>
          </div>
          {marker.length === 4 && outline.length >= 3 && (
            <label className="check">
              <input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
              基準マーカーの四隅と輪郭が正しい位置にあることを目で確認した
            </label>
          )}
          {res && !res.ok && <Level level="caution">{res.failureReason}</Level>}
          {res?.ok && (
            <section className="card result" aria-live="polite">
              <p className="small muted">推定・要確認（未検証の試作）</p>
              <dl className="dl measure-out">
                <dt>長径</dt><dd>{res.longAxisMm} mm</dd>
                <dt>直交する最大径</dt><dd>{res.perpendicularAxisMm} mm</dd>
                <dt>長径×直交最大径</dt><dd>{res.productCm2} cm²</dd>
                <dt>投影面積（輪郭）</dt><dd>{res.projectedAreaCm2} cm²</dd>
              </dl>
              {res.warnings.map((w, i) => <Level key={i} level="caution">{w}</Level>)}
              <p className="small">DESIGN-R の大きさ（S）は「長径×それに直交する最大径」で評価します。投影面積とは別の値です。</p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
