import { Link } from "react-router";
import { useContent } from "../lib/content";
import { settings, useSettings } from "../lib/store";
import { Loading, PageHead } from "../components/ui";

export default function Favorites() {
  const content = useContent();
  const s = useSettings();
  if (content.status !== "ready") return <Loading state={content} />;
  const tools = content.manifest!.tools;
  return (
    <div className="stack">
      <PageHead title="お気に入り" back={false} sub="保存するのはツール名だけです" />
      {s.favorites.length === 0 ? (
        <div className="empty">ツールの画面で ☆ を押すと、ここに並びます。</div>
      ) : (
        <div className="list">
          {s.favorites.map((id, i) => {
            const t = tools.find((x) => x.id === id);
            return (
              <div key={id} className="favrow">
                {t ? <Link to={`/tool/${id}`}><b>{t.title.ja}</b><small>{t.summary.ja}</small></Link> : <span className="muted">公開を終了したツール（{id}）</span>}
                <div className="favctl">
                  <button className="iconbtn" disabled={i === 0} onClick={() => settings.moveFavorite(id, -1)} aria-label="上へ">↑</button>
                  <button className="iconbtn" disabled={i === s.favorites.length - 1} onClick={() => settings.moveFavorite(id, 1)} aria-label="下へ">↓</button>
                  <button className="iconbtn" onClick={() => settings.toggleFavorite(id)} aria-label="削除">×</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
