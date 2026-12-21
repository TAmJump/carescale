import { useEffect, useState } from "react";
import type { Tool } from "@carescale/schema";
import { useTarget } from "../lib/context";

type Asset = Tool["assets"][number];

// 画像直下に日本語ラベルを常に表示する（v4.0）。PNG 内に四角枠があるので UI では枠を重ねない。
export function Fig({ a, pressed, onPress, size }: { a: Asset; pressed?: boolean; onPress?: () => void; size?: "l" }) {
  const img = <img src={a.publicPath} alt={a.alt.ja} loading="lazy" draggable={false} className={a.frameEmbedded === false ? "framed" : undefined} />;
  return (
    <figure className={"vfig" + (pressed ? " on" : "") + (size ? " vfig-" + size : "")}>
      {onPress ? (
        <button type="button" className="vfig-btn" aria-pressed={!!pressed} aria-label={a.caption?.ja ?? a.alt.ja} onClick={onPress}>
          {img}
          {pressed && <span className="vfig-check" aria-hidden>✓</span>}
        </button>
      ) : img}
      <figcaption>{a.caption?.ja ?? a.alt.ja}</figcaption>
    </figure>
  );
}

// 選んだ1〜2枚を全画面で拡大・並べて比較
export function CompareOverlay({ items, onClose }: { items: Asset[]; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="vcompare" role="dialog" aria-modal="true" aria-label="画像を拡大して比較">
      <div className="vcompare-head">
        <b>{items.length === 2 ? "2枚を並べて比較" : "拡大"}</b>
        <button className="iconbtn" onClick={onClose} aria-label="閉じる">×</button>
      </div>
      <div className={"vcompare-body n" + items.length}>
        {items.map((a) => (
          <figure key={a.id} className="vcompare-fig">
            <img src={a.publicPath} alt={a.alt.ja} className={a.frameEmbedded === false ? "framed" : undefined} />
            <figcaption>{a.caption?.ja ?? a.alt.ja}</figcaption>
          </figure>
        ))}
      </div>
      <p className="small muted center">生成イラスト・医療監修前。図だけで判定しないでください。</p>
    </div>
  );
}

export default function Gallery({ tool, position }: { tool: Tool; position: "first" | "after" }) {
  const t = useTarget();
  const [sel, setSel] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const byId = Object.fromEntries(tool.assets.map((a) => [a.id, a]));
  const sections = tool.gallery.filter((g) => g.position === position);
  if (!sections.length) return null;
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s.slice(-1), id]));
  return (
    <>
      {sections.map((g, gi) => {
        let list = g.assetIds.map((id) => byId[id]).filter(Boolean) as Asset[];
        const filtered = g.skinFilter && t.skin !== "unspecified";
        if (filtered) list = list.filter((a) => !a.skinTone || a.skinTone === t.skin);
        return (
          <section key={gi} className="card vgal" aria-label={g.title.ja}>
            <div className="qv-head"><b>{g.title.ja}</b>{filtered && <span className="tag">肌の色で絞り込み中</span>}</div>
            {list.length ? (
              <div className={"vgrid n" + Math.min(list.length, 8)}>
                {list.map((a) => <Fig key={a.id} a={a} pressed={sel.includes(a.id)} onPress={() => toggle(a.id)} />)}
              </div>
            ) : <p className="small muted">該当する比較画像は準備中です。正式資料を確認してください。</p>}
            {g.note && <p className="small muted vgal-note">{g.note.ja}</p>}
          </section>
        );
      })}
      {sel.length > 0 && (
        <div className="vsel-bar" role="region" aria-label="選択中の画像">
          <span>{sel.length}枚選択中</span>
          <button className="btn" onClick={() => setSel([])}>選択を解除</button>
          <button className="btn btn-primary" onClick={() => setOpen(true)}>{sel.length === 2 ? "2枚を並べて比較" : "拡大して見る"}</button>
        </div>
      )}
      {open && <CompareOverlay items={sel.map((id) => byId[id]).filter(Boolean) as Asset[]} onClose={() => setOpen(false)} />}
    </>
  );
}
