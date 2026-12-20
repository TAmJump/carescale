import { Link } from "react-router";
export default function NotFound() {
  return <div className="empty">ページが見つかりません。公開を終了したツールの可能性があります。<br /><Link to="/">ホームへ戻る</Link></div>;
}
