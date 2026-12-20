import { useSearchParams } from "react-router";
import { searchTools } from "@carescale/core";
import { CATEGORY_LABEL } from "@carescale/schema";
import { useContent } from "../lib/content";
import { useSettings } from "../lib/store";
import { Loading, ToolRow } from "../components/ui";
import { RoleFilter } from "./Home";

export default function Search() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get("q") ?? "";
  const cat = sp.get("cat") ?? "";
  const content = useContent();
  const s = useSettings();
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const results = content.manifest ? searchTools(content.manifest.tools, q, { role: s.role || undefined, category: cat || undefined }) : [];

  return (
    <div className="stack">
      <div className="searchbox">
        <span aria-hidden>⌕</span>
        <input autoFocus value={q} onChange={(e) => set("q", e.target.value)} placeholder="ツール名・略語・英語で検索" aria-label="評価ツールを検索" enterKeyHint="search" />
        {q && <button className="iconbtn" aria-label="クリア" onClick={() => set("q", "")}>×</button>}
      </div>
      <p className="hint">検索できるのはツール名だけです。患者さんの名前や情報は入力しないでください。</p>
      <RoleFilter />
      <div className="chips scroll-x">
        <button className={"chip" + (!cat ? " on" : "")} onClick={() => set("cat", "")}>すべて</button>
        {Object.entries(CATEGORY_LABEL).map(([id, c]) => (
          <button key={id} className={"chip" + (cat === id ? " on" : "")} onClick={() => set("cat", id)}>{c.ja}</button>
        ))}
      </div>
      {content.status !== "ready" ? <Loading state={content} /> : results.length === 0 ? (
        <div className="empty">該当する公開ツールはありません。</div>
      ) : (
        <div className="list">{results.map((t) => <ToolRow key={t.id} tool={t} />)}</div>
      )}
    </div>
  );
}
