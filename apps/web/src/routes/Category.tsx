import { useParams } from "react-router";
import { CATEGORY_LABEL } from "@carescale/schema";
import { useContent } from "../lib/content";
import { useSettings } from "../lib/store";
import { Loading, PageHead, ToolRow } from "../components/ui";
import { RoleFilter } from "./Home";
import NotFound from "./NotFound";

export default function Category() {
  const { id = "" } = useParams();
  const content = useContent();
  const s = useSettings();
  const cat = CATEGORY_LABEL[id as keyof typeof CATEGORY_LABEL];
  if (!cat) return <NotFound />;
  const tools = (content.manifest?.tools ?? []).filter((t) => t.category === id && (!s.role || t.roles.includes(s.role as never)));
  return (
    <div className="stack">
      <PageHead title={cat.ja} sub={content.status === "ready" ? `${tools.length}件` : undefined} />
      <RoleFilter />
      {content.status !== "ready" ? <Loading state={content} /> : tools.length === 0 ? (
        <div className="empty">このカテゴリの公開ツールは準備中です。{!navigator.onLine && "（オフラインのため最新の一覧を取得できていない可能性があります）"}</div>
      ) : (
        <div className="list">{tools.map((t) => <ToolRow key={t.id} tool={t} />)}</div>
      )}
    </div>
  );
}
