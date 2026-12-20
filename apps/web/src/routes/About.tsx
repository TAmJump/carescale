import { PageHead } from "../components/ui";
import { Logo } from "../components/Layout";

export default function About() {
  return (
    <div className="stack about">
      <PageHead title="このアプリについて" />
      <div className="card stack-s">
        <Logo />
        <p>看護・介護・救急の現場で、観察・評価・確認の基準を共通にするための参照ツールです。</p>
        <p className="small muted">運営：株式会社GMS</p>
      </div>
      <div className="card stack-s">
        <h2 className="h3">緊急のとき</h2>
        <p>アプリの操作を優先しないでください。所属施設の手順に従い、必要なときは救急要請（119）をしてください。</p>
      </div>
      <div className="card stack-s">
        <h2 className="h3">できること・しないこと</h2>
        <ul>
          <li>評価基準・観察点の参照と、人が選んだ内容に基づく判定表・計算の補助</li>
          <li>撮影した画像と参照図の見比べ（端末内のみ）</li>
          <li>カルテ・看護記録・介護記録ではありません。結果や写真は保存しません</li>
          <li>診断・治療・投薬・搬送の要否は決めません。医療専門職の評価と施設の手順を優先してください</li>
        </ul>
      </div>
      <div className="card stack-s">
        <h2 className="h3">収録の方針</h2>
        <p className="small">各評価基準は、原典・公式資料の版を確認し、医療監修と利用許諾の確認が済んだものだけを公開します。独自の点数・色分け・閾値は作りません。誤りに気づいた場合は、設定画面の「お問い合わせ・誤りの報告」から連絡してください。対象のツールを停止して確認します。</p>
      </div>
      <div className="card stack-s" id="privacy">
        <h2 className="h3">プライバシー</h2>
        <p className="small">入力した内容・撮影した写真・評価結果は、端末の外に送信せず、保存もしません。画面を閉じる・別のツールに移る・一定時間操作しないと破棄されます。端末に保存するのは、お気に入りのツール名と職種の設定だけです。アクセス解析・広告のための外部サービスは使っていません。写真は、氏名がなくても健康に関する情報として扱われる場合があります。撮影は施設のルールと必要な同意のもとで行ってください。</p>
      </div>
      <div className="card stack-s" id="terms">
        <h2 className="h3">利用規約（要旨）</h2>
        <p className="small">本アプリは観察情報の参照を補助するものであり、医療専門職の評価や施設の手順に代わるものではありません。表示内容は各原典・施設基準と照らして確認してください。デモ版の表示内容は架空のデータです。正式な利用規約は公開版で掲載します。</p>
      </div>
    </div>
  );
}
