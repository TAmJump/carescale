import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { CATEGORY_LABEL, ROLE_LABEL, type Tool, splitTitle, itemImage } from "@carescale/schema";
import { useTool } from "../../../lib/content";
import { ASSETS } from "../../../content/assets";
import { C } from "../../../lib/theme";
import { Btn, Card, Empty, FavButton, Level, Screen, T } from "../../../components/ui";
import QuickView from "../../../components/QuickView";
import Gallery, { AgeNotice, FigCell, TargetPicker } from "../../../components/Gallery";
import { Linking } from "react-native";

type Asset = Tool["assets"][number];

function AudioAsset({ a }: { a: Asset }) {
  const player = useAudioPlayer(ASSETS[a.publicPath!]);
  const st = useAudioPlayerStatus(player);
  return (
    <Card>
      <Btn title={st.playing ? "停止" : "再生"} onPress={() => { if (st.playing) player.pause(); else { player.seekTo(0); player.play(); } }} />
      {a.caption && <T small muted>{a.caption.ja}</T>}
    </Card>
  );
}

export default function ToolScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tool, state } = useTool(id);
  const [zoom, setZoom] = useState<Asset | null>(null);
  const { width } = useWindowDimensions();
  if (!tool) return <Screen><Empty>ツールが見つかりません。公開を終了した可能性があります。</Empty></Screen>;
  const shown = new Set([...tool.gallery.flatMap((g) => g.assetIds), ...(tool.quickView?.panels ?? []).map((p) => p.assetId)]);
  const images = tool.assets.filter((a) => a.kind !== "audio" && a.publicPath && ASSETS[a.publicPath] && !shown.has(a.id));
  const audios = tool.assets.filter((a) => a.kind === "audio" && a.publicPath && ASSETS[a.publicPath]);
  const refs = state.manifest.references.filter((r) => tool.referenceIds.includes(r.id));
  const hasInput = tool.fields.length > 0 || tool.type === "FLOW";
  const figW = images.length > 1 ? (Math.min(width, 700) - 42) / 2 : Math.min(width, 700) - 32;

  return (
    <Screen>
      <Stack.Screen options={{ title: splitTitle(tool.title.ja)[0], headerRight: () => <FavButton id={tool.id} /> }} />
      {splitTitle(tool.title.ja)[1] ? <T small style={{ opacity: 0.75 }}>{splitTitle(tool.title.ja)[1]}</T> : null}
      <T small muted>{CATEGORY_LABEL[tool.category].ja} · {tool.roles.map((r) => ROLE_LABEL[r]).join("・")}向け · 版 {tool.standardEdition ?? tool.contentVersion}</T>
      {tool.status === "demo" && <Level level="caution">架空のデモデータです。実際の評価には使用できません。</Level>}
      {tool.status === "review" && <Level level="caution">確認版：医療監修・利用許諾の手続き前の内容です。原典・施設の基準と照らして使ってください。</Level>}
      {(() => { const h = itemImage(tool, "hero"); return h?.publicPath && ASSETS[h.publicPath] ? <Image source={ASSETS[h.publicPath]} style={{ width: "100%", maxWidth: 320, aspectRatio: 1, alignSelf: "center" }} contentFit="contain" accessibilityLabel={h.alt.ja} /> : null; })()}
      <TargetPicker tool={tool} />
      <AgeNotice tool={tool} />
      <Gallery tool={tool} position="first" />
      <Card>
        <T b muted>早見表</T>
        <QuickView tool={tool} />
        {tool.quickView?.type === "placeholder" && <T small muted>正式な図版は承認後に収録します。※画面イメージで、分類基準の表示例ではありません。</T>}
        <T small muted>版 {tool.standardEdition ?? tool.contentVersion} ／ 出典 {refs.length ? refs.map((r) => r.title.split("｜")[0]).filter((x, i, a) => a.indexOf(x) === i).join("、") : tool.status === "demo" ? "なし（架空データ）" : "照合中"} ／ 監修 {tool.clinicalReview.status === "approved" ? tool.clinicalReview.reviewedAt : "未監修"}</T>
      </Card>
      {tool.explainer?.length ? (
        <Card>
          <T b muted>しくみ</T>
          {tool.explainer.map((x, i) => (
            <View key={i} style={{ gap: 4, paddingTop: i ? 10 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <T b>{x.heading.ja}</T>
              {x.body.map((b, j) => <T key={j}>{b.ja}</T>)}
              {x.table && x.table.rows.map((r, k) => <T key={"r" + k} small>{x.table!.columns.map((c, m) => `${c.ja}：${r[m] ?? ""}`).join("　")}</T>)}
            </View>
          ))}
        </Card>
      ) : null}
      <Gallery tool={tool} position="after" />
      {tool.permissions.measureLocal && <Btn title="大きさを測る（試作）" onPress={() => router.push(`/tool/${tool.id}/measure`)} />}
      {tool.printCard?.enabled && <Btn title="カードを作る・印刷（Web版で開く）" onPress={() => Linking.openURL("https://care.115en.com/cards")} />}
      <T style={{ fontSize: 18, lineHeight: 28 }}>{tool.summary.ja}</T>

      {images.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {images.map((a) => (
            <FigCell key={a.id} a={a} w={figW} onPress={() => setZoom(a)} />
          ))}
        </View>
      )}
      {audios.map((a) => <AudioAsset key={a.id} a={a} />)}

      {tool.table && tool.quickView?.type !== "table" && (
        <Card>
          <ScrollView horizontal>
            <View>
              {[tool.table.columns.map((c) => c.ja), ...tool.table.rows].map((row, i) => (
                <View key={i} style={{ flexDirection: "row" }}>
                  {row.map((c, j) => (
                    <Text key={j} style={{ minWidth: 110, padding: 8, borderWidth: 0.5, borderColor: C.line, fontWeight: i === 0 || j === 0 ? "700" : "400", backgroundColor: i === 0 ? C.surface : C.white, color: C.ink }}>{c}</Text>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
          {tool.table.population && <T small muted>対象：{tool.table.population.ja}</T>}
          {tool.table.note && <T small>{tool.table.note.ja}</T>}
        </Card>
      )}

      {tool.observationPoints.length > 0 && (
        <Card>
          <T b>観察点・比較基準</T>
          {tool.observationPoints.map((p, i) => <T key={i}>・{p.ja}</T>)}
        </Card>
      )}
      {(tool.target || tool.exclusions) && (
        <Card>
          {tool.target && <T><T b>対象 </T>{tool.target.ja}</T>}
          {tool.exclusions && <T><T b>対象外 </T>{tool.exclusions.ja}</T>}
        </Card>
      )}
      {tool.limits.length > 0 && (
        <Level level="info"><T b>このツールで判断できないこと</T>{tool.limits.map((l, i) => <T key={i}>・{l.ja}</T>)}</Level>
      )}

      {hasInput && (
        <Btn kind="primary" disabled={state.expired && tool.type !== "FLOW"} title={tool.type === "FLOW" ? "観察フローを開始" : tool.type === "CALC" ? "計算を開始" : "評価を開始"} onPress={() => router.push(`/tool/${tool.id}/assess`)} />
      )}
      {tool.permissions.cameraLocal && <Btn title="画像を並べて比較" onPress={() => router.push(`/tool/${tool.id}/compare`)} />}
      <Level level="info">AI支援は検証中のため、現在は利用できません。</Level>
      {tool.cautions.map((c, i) => <Level key={i} level="caution">{c.ja}</Level>)}

      <Card>
        <T b>根拠資料・版・監修</T>
        <T small>コンテンツ版：{tool.contentVersion}</T>
        <T small>医療監修：{tool.clinicalReview.status === "approved" ? `承認済（${tool.clinicalReview.reviewedAt}）` : "未監修"}</T>
        <T small>利用許諾：{tool.rights.status === "approved" ? "確認済" : tool.rights.status === "not_required" ? "不要（自社作成）" : "確認中"}</T>
        {refs.length > 0 ? refs.map((r) => <T key={r.id} small>・{r.title}{r.edition ? `（${r.edition}）` : ""}</T>) : <T small muted>参照元：{tool.status === "demo" ? "なし（架空データ）" : "—"}</T>}
      </Card>
      <T small muted>このツールは観察情報の参照を補助するものです。医療専門職の評価や施設の手順に代わるものではありません。</T>

      <Modal visible={!!zoom} transparent={false} animationType="fade" onRequestClose={() => setZoom(null)}>
        <View style={{ flex: 1, backgroundColor: C.white }}>
          {zoom && (
            <ScrollView maximumZoomScale={4} minimumZoomScale={1} centerContent contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}>
              <Image source={ASSETS[zoom.publicPath!]} style={{ width: "100%", aspectRatio: 1.5 }} contentFit="contain" accessibilityLabel={zoom.alt.ja} />
            </ScrollView>
          )}
          <View style={{ padding: 16, paddingBottom: 40 }}><Btn title="閉じる" onPress={() => setZoom(null)} /></View>
        </View>
      </Modal>
    </Screen>
  );
}
