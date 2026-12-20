// AI Gateway（Cloudflare Worker）— 初期版は常に無効（deny-by-default）
// 有効化には医療監修・法務・セキュリティの承認と、環境変数 AI_REFERENCE_ENABLED="true" が必要。
// 画像AI（vision-eval / clinical-image）は本番では常に拒否する。
// 質問・画像・回答はログに出さない。
export interface Env { AI_REFERENCE_ENABLED?: string }

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method !== "POST") return json(405, { status: "blocked" });
    if (url.pathname === "/api/v1/vision-eval") return json(403, { status: "blocked", message: "画像AIは検証環境以外では利用できません" });
    if (url.pathname === "/api/v1/assist") {
      if (env.AI_REFERENCE_ENABLED !== "true") return json(503, { status: "unavailable", message: "AI支援は検証中です" });
      return json(501, { status: "unavailable", message: "未実装（承認済み資料インデックスの作成後に実装）" });
    }
    return json(404, { status: "blocked" });
  },
};
