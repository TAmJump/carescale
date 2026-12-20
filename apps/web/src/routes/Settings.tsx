import { Link } from "react-router";
import { useState } from "react";
import { reloadContent, useContent } from "../lib/content";
import { settings } from "../lib/store";
import { PageHead } from "../components/ui";
import { RoleFilter } from "./Home";

export default function Settings() {
  const content = useContent();
  const m = content.manifest;
  const [msg, setMsg] = useState("");
  const clearAll = async () => {
    settings.reset();
    navigator.serviceWorker?.controller?.postMessage("clear-cache");
    if ("caches" in window) { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); }
    setMsg("設定とオフライン資料を削除しました。");
  };
  return (
    <div className="stack">
      <PageHead title="設定" back={false} />
      <section className="card stack-s">
        <h2 className="h3">職種</h2>
        <p className="small muted">選んだ職種向けのツールを優先して表示します。</p>
        <RoleFilter />
      </section>
      <section className="card stack-s">
        <h2 className="h3">言語</h2>
        <p className="small">日本語（英語は監修済みの項目から順に対応予定）</p>
      </section>
      <section className="card stack-s">
        <h2 className="h3">オフライン資料</h2>
        <dl className="dl small">
          <dt>コンテンツ版</dt><dd>{m?.contentVersion ?? "—"}</dd>
          <dt>収録ツール</dt><dd>{m ? `${m.tools.length}件` : "—"}</dd>
          <dt>有効期限</dt><dd>{m ? new Date(m.expiresAt).toLocaleDateString("ja-JP") : "—"}{content.expired && "（期限切れ）"}</dd>
        </dl>
        <button className="btn" onClick={async () => { await reloadContent(); setMsg("最新の資料を確認しました。"); }}>資料を更新</button>
      </section>
      <section className="card stack-s">
        <h2 className="h3">データ</h2>
        <p className="small muted">端末に保存しているのは、お気に入りのツール名と職種の設定だけです。入力内容・写真・結果の履歴はありません。</p>
        <button className="btn" onClick={clearAll}>設定とキャッシュを削除</button>
        {msg && <p className="small" role="status">{msg}</p>}
      </section>
      <section className="card links">
        <Link to="/about">このアプリについて・免責</Link>
        <Link to="/about#privacy">プライバシー</Link>
        <Link to="/about#terms">利用規約</Link>
        <a href="mailto:info@115en.com?subject=CARE%20SCALE%20%E3%81%8A%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B">お問い合わせ・誤りの報告</a>
      </section>
      <p className="small muted center">CARE SCALE. v{__APP_VERSION__}</p>
    </div>
  );
}
