import { Link, useNavigate } from "react-router";
import { useState } from "react";
import { CATEGORY_LABEL, SHORTCUTS, HOME_ICON } from "@carescale/schema";
import { useContent } from "../lib/content";
import { settings, useSettings, type RoleSetting } from "../lib/store";
import { Loading, ToolRow } from "../components/ui";

export const ROLE_FILTERS: { v: RoleSetting; label: string }[] = [
  { v: "", label: "全職種" }, { v: "care", label: "介護" }, { v: "nurse", label: "看護" }, { v: "ems", label: "救急" },
];

export function RoleFilter() {
  const s = useSettings();
  return (
    <div className="seg" role="radiogroup" aria-label="職種">
      {ROLE_FILTERS.map((r) => (
        <button key={r.v} role="radio" aria-checked={s.role === r.v} className={s.role === r.v ? "on" : ""} onClick={() => settings.setRole(r.v)}>
          {r.label}
        </button>
      ))}
    </div>
  );
}

export default function Home() {
  const content = useContent();
  const s = useSettings();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const tools = content.manifest?.tools ?? [];
  const visible = tools.filter((t) => !s.role || t.roles.includes(s.role as never));
  const favs = s.favorites.map((id) => tools.find((t) => t.id === id)).filter(Boolean);
  const counts = Object.fromEntries(Object.keys(CATEGORY_LABEL).map((c) => [c, visible.filter((t) => t.category === c).length]));

  return (
    <div className="stack">
      <form className="searchbox" role="search" onSubmit={(e) => { e.preventDefault(); nav(`/search?q=${encodeURIComponent(q)}`); }}>
        <span aria-hidden>⌕</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="褥瘡、便、瞳孔、心電図…" aria-label="評価ツールを検索" enterKeyHint="search" />
      </form>
      <RoleFilter />

      {content.status !== "ready" ? <Loading state={content} /> : (
        <>
          <section>
            <h2 className="h2">すぐに確認</h2>
            <div className="tiles tiles-quick">
              {SHORTCUTS.map((sc) => {
                const t = sc.ids.map((id) => tools.find((x) => x.id === id)).find(Boolean);
                return t ? (
                  <Link key={sc.key} to={`/tool/${t.id}`} className="tile">
                    <img className="ticon" src={HOME_ICON[sc.icon] ?? `/img/cat/${sc.icon}.png`} alt="" /><span>{sc.label}</span>
                  </Link>
                ) : (
                  <div key={sc.key} className="tile tile-empty" aria-disabled>
                    <img className="ticon" src={HOME_ICON[sc.icon] ?? `/img/cat/${sc.icon}.png`} alt="" /><span>{sc.label}</span><small>準備中</small>
                  </div>
                );
              })}
            </div>
            <Link to="/cards" className="btn cardbtn">カードを作る・印刷</Link>
          </section>
          <section>
            <h2 className="h2">評価ツール</h2>
            <div className="tiles">
              {Object.entries(CATEGORY_LABEL).map(([id, c]) => (
                <Link key={id} to={`/category/${id}`} className={"tile" + (counts[id] ? "" : " tile-empty")}>
                  <img className="ticon" src={HOME_ICON[id] ?? `/img/cat/${c.icon}.png`} alt="" />
                  <span>{c.ja}</span>
                  <small>{counts[id] ? `${counts[id]}件` : "準備中"}</small>
                </Link>
              ))}
            </div>
          </section>
          {favs.length > 0 && (
            <section>
              <h2 className="h2">お気に入り</h2>
              <div className="list">{favs.map((t) => <ToolRow key={t!.id} tool={t!} />)}</div>
            </section>
          )}
          {content.manifest?.mode === "demo" && (
            <p className="note">確認版：収録している評価基準は、医療監修と利用許諾の手続き前の内容です。正式版では監修・許諾が済んだものから順に公開します。</p>
          )}
        </>
      )}
    </div>
  );
}
