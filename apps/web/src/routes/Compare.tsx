import { splitTitle } from "@carescale/schema";
import { Link, useNavigate, useParams } from "react-router";
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPE } from "react";
import { useTool } from "../lib/content";
import { FLAGS } from "../lib/flags";
import { captureFrame, checkQuality, cropCanvas, loadFile, QUALITY_TEXT, startCamera, stopStream, wipeCanvas, type QualityFlag } from "../lib/media";
import { Level, Loading, PageHead } from "../components/ui";
import NotFound from "./NotFound";

const IDLE_MS = 10 * 60 * 1000; // 無操作10分で破棄

type Step = "notice" | "camera" | "review" | "compare";

type Pos = { x: number; y: number };
function Pannable({ src, alt, zoom, pos: cpos, setPos: csetPos, boxRef }: { src: string; alt: string; zoom: number; pos?: Pos; setPos?: (p: Pos) => void; boxRef?: React.RefObject<HTMLDivElement | null> }) {
  const [lpos, lsetPos] = useState<Pos>({ x: 0, y: 0 });
  const pos = cpos ?? lpos;
  const setPos = csetPos ?? lsetPos;
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  useEffect(() => { if (zoom === 1) setPos({ x: 0, y: 0 }); }, [zoom]);
  const down = (e: RPE) => { (e.target as Element).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y }; };
  const move = (e: RPE) => { const d = drag.current; if (d) setPos({ x: d.px + (e.clientX - d.x) / zoom, y: d.py + (e.clientY - d.y) / zoom }); };
  return (
    <div className="pan" ref={boxRef} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
      <img src={src} alt={alt} draggable={false} style={{ transform: `scale(${zoom}) translate(${pos.x}px, ${pos.y}px)` }} />
    </div>
  );
}

export default function Compare() {
  const { id } = useParams();
  const nav = useNavigate();
  const { tool, state } = useTool(id);
  const [step, setStep] = useState<Step>("notice");
  const [err, setErr] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [flags, setFlags] = useState<QualityFlag[]>([]);
  const [refIdx, setRefIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [hidden, setHidden] = useState(false);
  const [cz, setCz] = useState(1);
  const [cpos, setCpos] = useState<Pos>({ x: 0, y: 0 });
  const cropBox = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const urlRef = useRef<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // すべて破棄：カメラ停止、Object URL 解放、canvas 消去、参照解除
  const discard = useCallback(() => {
    stopStream(streamRef.current); streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current); urlRef.current = null;
    wipeCanvas(canvasRef.current); canvasRef.current = null;
    if (fileRef.current) fileRef.current.value = "";
    setUrl(null); setFlags([]); setZoom(1);
  }, []);

  useEffect(() => () => discard(), [discard]); // 画面を離れたら破棄
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        setHidden(true);
        stopStream(streamRef.current); streamRef.current = null; // バックグラウンドでカメラを止める
        setStep((s) => (s === "camera" ? "notice" : s));
      }
    };
    const onLeave = () => discard();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onLeave);
    return () => { document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", onLeave); };
  }, [discard]);
  useEffect(() => {
    let t = setTimeout(() => { discard(); setStep("notice"); setErr("一定時間操作がなかったため、画像を破棄しました。"); }, IDLE_MS);
    const bump = () => { clearTimeout(t); t = setTimeout(() => { discard(); setStep("notice"); setErr("一定時間操作がなかったため、画像を破棄しました。"); }, IDLE_MS); };
    window.addEventListener("pointerdown", bump); window.addEventListener("keydown", bump);
    return () => { clearTimeout(t); window.removeEventListener("pointerdown", bump); window.removeEventListener("keydown", bump); };
  }, [discard]);

  if (state.status !== "ready") return <Loading state={state} />;
  if (!tool) return <NotFound />;
  if (!FLAGS.camera_local || !tool.permissions.cameraLocal) {
    return <div className="stack"><PageHead title="画像比較" /><div className="empty">このツールは画像比較に対応していません。<br /><Link to={`/tool/${tool.id}`}>基準を開く</Link></div></div>;
  }
  const refs = tool.assets.filter((a) => a.kind !== "audio" && a.publicPath);
  const ref = refs[refIdx];

  const accept = (blob: Blob, canvas: HTMLCanvasElement) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    wipeCanvas(canvasRef.current);
    canvasRef.current = canvas;
    urlRef.current = URL.createObjectURL(blob);
    setUrl(urlRef.current);
    setFlags(checkQuality(canvas));
    setStep("review");
  };

  const openCamera = async () => {
    setErr(""); setHidden(false);
    try {
      const s = await startCamera();
      streamRef.current = s;
      setStep("camera");
      requestAnimationFrame(() => { if (videoRef.current) { videoRef.current.srcObject = s; videoRef.current.play().catch(() => {}); } });
    } catch (e) {
      setErr((e as Error).name === "NotAllowedError" ? "カメラの使用が許可されませんでした。端末の画像を選ぶか、基準だけを確認できます。" : "この端末ではカメラを起動できません。端末の画像を選ぶか、基準だけを確認できます。");
    }
  };
  const shoot = async () => {
    const v = videoRef.current; if (!v || !v.videoWidth) return;
    const { blob, canvas } = await captureFrame(v);
    stopStream(streamRef.current); streamRef.current = null; v.srcObject = null;
    accept(blob, canvas);
  };
  const pick = async (f: File | undefined) => {
    setErr(""); setHidden(false);
    if (!f) return;
    try { const { blob, canvas } = await loadFile(f); accept(blob, canvas); }
    catch (e) { setErr((e as Error).message === "too_large" ? "画像が大きすぎます。" : "画像として読み込めませんでした。"); }
    finally { if (fileRef.current) fileRef.current.value = ""; }
  };
  const finish = () => { discard(); nav(`/tool/${tool.id}`, { replace: true }); };
  // 表示中の範囲で切り抜く（元画像は破棄し、切り抜いた画像だけを残す）
  const doCrop = async () => {
    const src = canvasRef.current, box = cropBox.current;
    if (!src || !box) return;
    const cw = box.clientWidth, ch = box.clientHeight, w = src.width, h = src.height;
    const s0 = Math.min(cw / w, ch / h), dw = w * s0, dh = h * s0;
    const x0 = (-cw / (2 * cz) - cpos.x + dw / 2) / s0, x1 = (cw / (2 * cz) - cpos.x + dw / 2) / s0;
    const y0 = (-ch / (2 * cz) - cpos.y + dh / 2) / s0, y1 = (ch / (2 * cz) - cpos.y + dh / 2) / s0;
    const r = { x: Math.max(0, x0), y: Math.max(0, y0), w: Math.min(w, x1) - Math.max(0, x0), h: Math.min(h, y1) - Math.max(0, y0) };
    if (r.w < 20 || r.h < 20) return;
    const { blob, canvas } = await cropCanvas(src, r);
    accept(blob, canvas);
    setCz(1); setCpos({ x: 0, y: 0 });
  };

  return (
    <div className="stack compare">
      <PageHead title="画像比較" sub={splitTitle(tool.title.ja)[0]} right={<button className="iconbtn" onClick={finish} aria-label="写真を破棄して終了">×</button>} />
      <p className="hint">写真はこの画面の中だけで使い、保存・送信しません。</p>
      {err && <Level level="caution">{err}</Level>}

      {step === "notice" && (
        <div className="stack">
          <Level level="info">
            <b>撮影の前に</b>
            <ul>
              <li>施設のルールと、必要な同意を確認してください。</li>
              <li>顔・氏名・名札・リストバンド・書類が写らないようにしてください。</li>
              <li>端末のカメラやファイル選択を使うと、端末側に別のコピーが残る場合があります。削除は施設のルールに従ってください。</li>
            </ul>
          </Level>
          <button className="btn btn-primary" onClick={openCamera}>確認した・カメラで撮影</button>
          <label className="btn">
            端末の画像を選ぶ
            <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          <Link className="btn btn-ghost" to={`/tool/${tool.id}`}>撮影せずに基準を見る</Link>
        </div>
      )}

      {step === "camera" && (
        <div className="stack">
          <div className="viewfinder"><video ref={videoRef} playsInline muted autoPlay aria-label="カメラのプレビュー" /></div>
          <div className="row">
            <button className="btn" onClick={() => { discard(); setStep("notice"); }}>やめる</button>
            <button className="btn btn-primary grow" onClick={shoot}>撮影</button>
          </div>
        </div>
      )}

      {step === "review" && url && !hidden && (
        <div className="stack">
          <div className="viewfinder"><Pannable src={url} alt="撮影した画像（確認用）" zoom={cz} pos={cpos} setPos={setCpos} boxRef={cropBox} /></div>
          <label className="zoom">拡大 <input type="range" min={1} max={4} step={0.25} value={cz} onChange={(e) => setCz(Number(e.target.value))} aria-label="切り抜きの拡大率" /> <span>{cz.toFixed(2)}×</span></label>
          <button className="btn" onClick={doCrop} disabled={cz === 1 && cpos.x === 0 && cpos.y === 0}>表示中の範囲で切り抜く</button>
          <p className="small muted">見たい部分を拡大・移動してから切り抜くと、比較画面で大きく表示できます。</p>
          {flags.length > 0
            ? <Level level="caution"><b>撮り直しの目安</b><ul>{flags.map((f) => <li key={f}>{QUALITY_TEXT[f]}</li>)}</ul><small>画像の補正はしていません。</small></Level>
            : <p className="small muted">明るさ・ピントの簡易チェックで問題は見つかりませんでした（判定ではありません）。</p>}
          <div className="row">
            <button className="btn" onClick={() => { discard(); setStep("notice"); }}>撮り直す</button>
            <button className="btn btn-primary grow" onClick={() => setStep("compare")}>この画像で比較</button>
          </div>
        </div>
      )}

      {step === "compare" && url && !hidden && (
        <div className="stack">
          <div className="cmp">
            <div><div className="cmp-label">観察画像</div><Pannable src={url} alt="観察画像" zoom={zoom} /></div>
            <div>
              <div className="cmp-label">参照（{ref ? (ref.isPhoto ? "実写" : "模式図") : "未収録"}）</div>
              {ref?.publicPath ? <Pannable src={ref.publicPath} alt={ref.alt.ja} zoom={zoom} /> : <div className="ph">承認済み参照画像は未収録</div>}
            </div>
          </div>
          <label className="zoom">拡大 <input type="range" min={1} max={4} step={0.25} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="拡大率" /> <span>{zoom.toFixed(2)}×</span></label>
          {refs.length > 1 && (
            <div className="chips scroll-x" role="radiogroup" aria-label="参照画像">
              {refs.map((a, i) => <button key={a.id} role="radio" aria-checked={i === refIdx} className={"chip" + (i === refIdx ? " on" : "")} onClick={() => setRefIdx(i)}>{a.caption?.ja ?? a.alt.ja}</button>)}
            </div>
          )}
          {tool.limits.length > 0 && <Level level="info">{tool.limits.map((l, i) => <div key={i}>{l.ja}</div>)}</Level>}
          <div className="row">
            <button className="btn" onClick={() => { discard(); setStep("notice"); }}>撮り直す</button>
            {tool.fields.length > 0 && <Link className="btn btn-primary grow" to={`/tool/${tool.id}/assess`}>基準で評価する</Link>}
          </div>
        </div>
      )}

      {hidden && step !== "notice" && (
        <div className="stack">
          <Level level="info">アプリが裏に回ったため、プレビューを隠しました。</Level>
          <div className="row"><button className="btn" onClick={() => setHidden(false)}>表示に戻す</button><button className="btn" onClick={() => { discard(); setHidden(false); setStep("notice"); }}>破棄して撮り直す</button></div>
        </div>
      )}

      <button className="btn btn-danger" onClick={finish}>写真を破棄して終了</button>
    </div>
  );
}
