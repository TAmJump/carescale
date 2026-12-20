import { useState } from "react";
import { Linking } from "react-native";
import { router } from "expo-router";
import Constants from "expo-constants";
import { refreshContent, useContent } from "../lib/content";
import { settings } from "../lib/store";
import { Btn, Card, RoleFilter, Screen, T } from "../components/ui";

export default function Settings() {
  const { manifest, expired, source } = useContent();
  const [msg, setMsg] = useState("");
  return (
    <Screen>
      <Card><T b>職種</T><T small muted>選んだ職種向けのツールを優先して表示します。</T><RoleFilter /></Card>
      <Card><T b>言語</T><T small>日本語（英語は監修済みの項目から順に対応予定）</T></Card>
      <Card>
        <T b>資料</T>
        <T small>コンテンツ版：{manifest.contentVersion}（{source === "remote" ? "最新を取得済" : "アプリ同梱"}）</T>
        <T small>収録ツール：{manifest.tools.length}件</T>
        <T small>有効期限：{new Date(manifest.expiresAt).toLocaleDateString("ja-JP")}{expired ? "（期限切れ）" : ""}</T>
        <Btn title="資料を更新" onPress={async () => { const r = await refreshContent(); setMsg(r === "updated" ? "最新の資料に更新しました。" : r === "same" ? "最新の資料です。" : "更新できませんでした。通信状態を確認してください。"); }} />
      </Card>
      <Card>
        <T b>データ</T>
        <T small muted>端末に保存しているのは、お気に入りのツール名と職種の設定だけです。入力内容・写真・結果の履歴はありません。</T>
        <Btn title="設定を削除" onPress={() => { settings.reset(); setMsg("設定を削除しました。"); }} />
      </Card>
      {!!msg && <T small>{msg}</T>}
      <Btn kind="ghost" title="このアプリについて・プライバシー・利用規約" onPress={() => router.push("/about")} />
      <Btn kind="ghost" title="お問い合わせ・誤りの報告" onPress={() => Linking.openURL("mailto:info@115en.com?subject=CARE%20SCALE")} />
      <T small muted style={{ textAlign: "center" }}>CARE SCALE. v{Constants.expoConfig?.version}</T>
    </Screen>
  );
}
