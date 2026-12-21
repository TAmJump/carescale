# sやるゼ！.

看護・介護・救急の観察・評価・確認基準を参照するツール（運営：株式会社GMS）。
Web版（PWA）とネイティブアプリ（iOS / Android, Expo）で、判定エンジン・データ形式・コンテンツを共用する。

> カルテ・看護記録・介護記録・診断システムではない。入力・写真・結果は保存も送信もしない。
> 仕様の原本：SE開発指示書 v1.2（社外秘のためリポジトリには含めない）。v1.1 で早見表と印刷カード、v1.2 で耐水用紙の選択・面付け・試し刷り・位置補正（content/papers/papers.json）を追加

## 構成

```
apps/web/          React + Vite の PWA（S01〜S10、カメラ比較、オフライン）
apps/mobile/       Expo（expo-router）のネイティブアプリ。core / schema / content を共用
packages/core/     判定エンジン（DOM非依存）：合計点・判定表・許可済み計算式・検索
packages/schema/   コンテンツのスキーマ（zod）
content/tools/     収録候補 T001〜T100（すべて draft。監修・許諾が済むまで公開しない）
content/demo/      架空のデモデータ（DEMO-001〜008。デモ版ビルドにだけ入る）
content/references 出典の台帳
scripts/           公開ゲート（build-content.ts）、モバイル同梱（sync-mobile-content.mjs）
services/assist/   AI Gateway（初期は常に無効）
tests/             判定エンジン・公開ゲートのテスト
docs/catalog.csv   収録候補100件の台帳
```

## コマンド

```bash
npm install
npm run dev          # デモ版で起動（http://localhost:5173）
npm run build        # デモ版ビルド（ステージング用）
npm run build:prod   # 本番ビルド（公開承認済みのツールだけ）
npm test             # 判定エンジン・公開ゲートのテスト
npm run typecheck
```

ネイティブアプリ：

```bash
npm run build                 # 先に Web 側でマニフェストを作る
cd apps/mobile && npm install
npm run sync-content          # マニフェストと素材をアプリに同梱
npx expo start                # 開発
npx eas-cli@latest build --platform all --profile preview   # テスト配布用ビルド
```

## 公開ゲート（scripts/build-content.ts）

本番ビルドに入る条件（1つでも欠けると出さない）：

1. `status: "published"`
2. `rights.status` が `approved` または `not_required`
3. `clinicalReview.status: "approved"`
4. 判定系（CHOICE / CALC）は `formula.validated: true` かつゴールデンケースあり
5. ゴールデンケース全件一致（不一致ならビルド失敗）
6. 素材がすべて `approvalId` 付き・医療監修済み

`draft` はどのモードでも出力しない（検索・オフライン一覧にも出ない）。デモ版ビルドだけ `status: "demo"` の架空データを含める。

## ツールの追加・公開の手順

1. `content/tools/T0xx.json` に原典どおりの項目・選択肢・点数・判定表を入力（独自の点数・閾値は作らない）
2. 原典の採点例を `testCases` に入れる（境界値・欠測・適用不可を含める）
3. 出典を `content/references/references.json` に登録し `referenceIds` で紐づけ
4. 医療監修者の承認 → `clinicalReview`、利用許諾の確認 → `rights` を更新
5. `status: "published"` にして PR。`npm test` と `npm run build:prod` が通ること

## 誤りが見つかったとき（失効・ロールバック）

対象ツールの `status` を `retired` にして本番ビルド・デプロイ。新しいマニフェストを配信した時点で表示から外れる。
オフライン端末は次に通信したときに反映される。マニフェストには有効期限（180日）があり、期限切れの端末は計算機能を止めて案内を出す。

## 機能フラグ

`apps/web/src/lib/flags.ts`：`camera_local=true`、`ai_reference=false`、`ai_vision_eval=false`、`ai_clinical_image=false`。
AI系はサーバー側（`services/assist`）でも拒否する。

## デプロイ（GitHub Pages）

- 公開URL：https://care.115en.com （DNS：Cloudflare の 115en.com に `care` CNAME → `tamjump.github.io`、DNSのみ）
- `main` に push すると `.github/workflows/pages.yml` がテスト・ビルドして自動公開
- 本番（承認済みツールだけ）に切り替えるときは、ワークフローの `npm run build` を `npm run build:prod` に変える
- GitHub Pages では `_headers` が効かないため、CSP 等のヘッダは Cloudflare 経由にする場合に別途設定する

## 未実装・今後

- 正式コンテンツ（T001〜T100）の入力 — 医療監修・利用許諾の確認待ち
- 撮影画像のトリミング（現状は拡大・移動で代替）、ネイティブ版の端末画像選択
- 英語表示、AI基準ナビ（承認後）
- 正式な利用規約・プライバシーポリシー


## 指示書 v4.0 の反映（2026-12-21）
- ブランド：sやるゼ！（ロゴ #F05B87／主要操作 #B72D5F／危険度は別の赤 #C0392B）
- 素材：`content/assets/v4/asset_manifest.json`（117点）。Web 用は `apps/web/public/img/v4/*.webp` に変換。旧 v2 画像は臨床画面で使わない（ビルドで拒否）
- 割当：`python3 scripts/content_v1.py && python3 scripts/content_v4.py` のあと `npm run content`
- 画像直下に日本語ラベル（figcaption）。縦2列・横4列。PNG 内に枠があるので UI で枠を重ねない（`frameEmbedded=false` のみ CSS 枠）
- 対象選択（年齢・性別・体格・肌色）はメモリのみ。肌色で参照画像を絞り込み、年齢は `ageRange` と照合して注意を出す
- カメラ計測（試作）：`/tool/:id/measure`。校正マーカー四隅＋利用者が確認した輪郭から長径・直交最大径・積・投影面積を推定（`packages/core` の `measureWound`）。保存・送信なし、深さは扱わない

## 奥行きセンサー（LiDAR）計測（iOS）
- ローカル Expo モジュール `apps/mobile/modules/sy-depth`（Swift / ARKit `sceneDepth`）。画像・深度マップ・信頼度・内部パラメータを1フレーム取得し、`packages/core` の `measureWithDepth` で3次元に戻して平面に投影して測る
- LiDAR 非搭載端末・Android・Expo Go では自動で校正マーカー方式になる
- ネイティブモジュールを含むため Expo Go では LiDAR は動かない。EAS Build（`eas build -p ios --profile preview`）で作ったアプリで使う
