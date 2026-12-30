import { Link, useNavigate } from "react-router";
import type { Tool } from "@carescale/schema";
import { CATEGORY_LABEL, ROLE_LABEL, TYPE_LABEL, splitTitle } from "@carescale/schema";
import type { ReactNode } from "react";
import { settings, useSettings } from "../lib/store";

export function ToolRow({ tool }: { tool: Tool }) {
  return (
    <Link to={`/tool/${tool.id}`} className="toolrow">
      <span className="toolrow-glyph" aria-hidden><img src={`/img/cat/${tool.icon ?? CATEGORY_LABEL[tool.category].icon}.png`} alt="" /></span>
      <span className="toolrow-body">
        <b>{splitTitle(tool.title.ja)[0]}</b>
        {splitTitle(tool.title.ja)[1] && <small className="formal">{splitTitle(tool.title.ja)[1]}</small>}
        <small>{tool.summary.ja}</small>
        <span className="toolrow-meta">
          <span className="type">{TYPE_LABEL[tool.type]}</span>
          {tool.roles.map((r) => <span key={r} className="role">{ROLE_LABEL[r]}</span>)}
        </span>
      </span>
      <span className="chev" aria-hidden>›</span>
    </Link>
  );
}

export function PageHead({ title, sub, right, back = true }: { title: string; sub?: string; right?: ReactNode; back?: boolean }) {
  const nav = useNavigate();
  return (
    <div className="pagehead">
      {back && (
        <button className="iconbtn" onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} aria-label="戻る">‹</button>
      )}
      <div className="pagehead-t">
        <h1>{splitTitle(title)[0]}</h1>
        {splitTitle(title)[1] && <small className="formal">{splitTitle(title)[1]}</small>}
        {sub && <small>{sub}</small>}
      </div>
      {right}
    </div>
  );
}

export function FavButton({ id }: { id: string }) {
  const s = useSettings();
  const on = s.favorites.includes(id);
  return (
    <button className={"iconbtn fav" + (on ? " on" : "")} aria-pressed={on} aria-label={on ? "お気に入りから外す" : "お気に入りに追加"} onClick={() => settings.toggleFavorite(id)}>
      {on ? "★" : "☆"}
    </button>
  );
}

export function Level({ level, children }: { level?: "info" | "caution" | "alert"; children: ReactNode }) {
  const mark = level === "alert" ? "！" : level === "caution" ? "△" : "i";
  const word = level === "alert" ? "要確認" : level === "caution" ? "注意" : "参考";
  return (
    <div className={"level level-" + (level ?? "info")}>
      <span className="level-mark" aria-hidden>{mark}</span>
      <span className="sr">{word}：</span>
      <div>{children}</div>
    </div>
  );
}

export function Loading({ state }: { state: { status: string; error?: string } }) {
  if (state.status === "error") return <div className="empty">{state.error}</div>;
  return <div className="empty">読み込み中…</div>;
}
