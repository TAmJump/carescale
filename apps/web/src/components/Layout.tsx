import { Link, NavLink, Outlet, useLocation } from "react-router";
import { useEffect } from "react";
import { useContent, useOnline } from "../lib/content";

export function Logo() {
  return (
    <span className="logo" aria-label="sやるゼ！">
      s<b>やるゼ！</b>
    </span>
  );
}

export default function Layout() {
  const online = useOnline();
  const content = useContent();
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  const demo = content.manifest?.mode === "demo";

  return (
    <div className={"app" + (loc.pathname.startsWith("/cards/print") ? " app-print" : "")}>
      <header className="top">
        <Link to="/" className="top-home"><Logo /></Link>
        <div className="top-status">
          {demo && <span className="badge badge-demo">確認版</span>}
          {!online && <span className="badge">オフライン</span>}
          <Link to="/settings" className="iconbtn iconbtn-img" aria-label="設定"><img src="/img/v4/nav_settings.webp" alt="" /></Link>
        </div>
      </header>
      {content.expired && (
        <div className="banner banner-alert" role="alert">
          コンテンツの有効期限が切れています。計算機能は停止中です。通信できる場所で更新し、公式資料も確認してください。
        </div>
      )}
      <main className="main">
        <Outlet />
      </main>
      <nav className="tabs" aria-label="メインメニュー">
        <NavLink to="/" end><img src="/img/v4/nav_home.webp" alt="" />ホーム</NavLink>
        <NavLink to="/search"><img src="/img/v4/nav_search.webp" alt="" />検索</NavLink>
        <NavLink to="/cards"><img src="/img/v4/nav_cards.webp" alt="" />カード</NavLink>
        <NavLink to="/favorites"><img src="/img/v4/nav_favorites.webp" alt="" />お気に入り</NavLink>
      </nav>
    </div>
  );
}
