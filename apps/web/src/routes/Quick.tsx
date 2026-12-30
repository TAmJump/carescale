import { splitTitle } from "@carescale/schema";
import { useNavigate, useParams } from "react-router";
import { useTool } from "../lib/content";
import { Loading } from "../components/ui";
import QuickView from "../components/QuickView";
import NotFound from "./NotFound";

// 早見表だけを全画面で表示（横向き・拡大で見比べる）
export default function Quick() {
  const { id } = useParams();
  const nav = useNavigate();
  const { tool, state } = useTool(id);
  if (state.status !== "ready") return <Loading state={state} />;
  if (!tool) return <NotFound />;
  return (
    <div className="quick-full" role="dialog" aria-label={`${tool.title.ja} 早見表`}>
      <div className="quick-bar">
        <b>{splitTitle(tool.title.ja)[0]}</b>
        <button className="iconbtn" onClick={() => (history.length > 1 ? nav(-1) : nav(`/tool/${tool.id}`))} aria-label="閉じる">×</button>
      </div>
      <div className="quick-body"><QuickView tool={tool} /></div>
      <p className="small muted quick-meta">版 {tool.standardEdition ?? tool.contentVersion}{tool.status === "demo" && " ／ 架空のデモデータ"}　横向きにすると大きく表示できます。</p>
    </div>
  );
}
