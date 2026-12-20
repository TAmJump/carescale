import { Link, useParams } from "react-router";
import { useTool } from "../lib/content";
import { FLAGS } from "../lib/flags";
import { Level, Loading, PageHead } from "../components/ui";
import NotFound from "./NotFound";

export default function Assist() {
  const { id } = useParams();
  const { tool, state } = useTool(id);
  if (state.status !== "ready") return <Loading state={state} />;
  if (!tool) return <NotFound />;
  const enabled = FLAGS.ai_reference && tool.permissions.aiReference;
  return (
    <div className="stack">
      <PageHead title="AI支援" sub={`${tool.title.ja} · 検証中`} />
      {!enabled ? (
        <Level level="info">
          <b>AI支援は現在利用できません（検証中）。</b>
          <p className="small">承認済みの資料を探す「基準ナビ」から順に、医療監修・法務・セキュリティの確認が済んだ段階で公開します。画像をAIで評価する機能は、公開の予定を決めていません。</p>
        </Level>
      ) : (
        <Level level="caution">AI補助・非確定。資料の場所を案内するだけで、評価や判断はしません。</Level>
      )}
      <Link className="btn btn-primary" to={`/tool/${tool.id}`}>基準の閲覧に戻る</Link>
    </div>
  );
}
