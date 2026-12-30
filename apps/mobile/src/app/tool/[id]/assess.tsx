import { splitTitle } from "@carescale/schema";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { evaluate, NA, UNKNOWN, type Value, type Values } from "@carescale/core";
import type { Tool } from "@carescale/schema";
import { itemImage } from "@carescale/schema";
import { Image } from "expo-image";
import { ASSETS } from "../../../content/assets";
import { useTool } from "../../../lib/content";
import { C, R } from "../../../lib/theme";
import { Btn, Card, Chip, Empty, Level, Screen, T } from "../../../components/ui";

// 入力・結果はこの画面のメモリ上だけ。保存・送信しない。

function Choice({ label, sub, on, onPress, compact, img }: { label: string; sub?: string; on: boolean; onPress: () => void; compact?: boolean; img?: number }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress}
      style={{ minHeight: 52, minWidth: compact ? 52 : undefined, flexGrow: compact ? 1 : undefined, borderWidth: on ? 2 : 1, borderColor: on ? C.red : C.line, backgroundColor: on ? C.redBg : C.white, borderRadius: 12, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: compact ? "center" : "space-between" }}>
      {img ? <Image source={img} style={{ width: 60, height: 60, marginVertical: 6, marginRight: 10 }} contentFit="contain" /> : null}
      <Text style={{ fontWeight: "700", fontSize: 16, color: C.ink, flexShrink: 1, flex: compact ? undefined : 1 }}>{label}</Text>
      {sub && <Text style={{ color: C.muted, marginLeft: 8 }}>{sub}</Text>}
    </Pressable>
  );
}

function FieldInput({ f, v, set, tool }: { f: Tool["fields"][number]; v: Value | undefined; set: (v: Value | undefined) => void; tool: Tool }) {
  // 数字だけのような短い選択肢（NRS など）のときだけ横に並べる。長い文言は縦に1行ずつ
  const many = (f.choices?.length ?? 0) > 6 && (f.choices ?? []).every((c) => c.label.ja.length <= 3);
  const img = (k: string) => { const a = itemImage(tool, k); return a?.publicPath ? ASSETS[a.publicPath] : undefined; };
  return (
    <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: R, padding: 14, gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <T b style={{ fontSize: 17 }}>{f.label.ja}</T>
        {f.required && <Text style={{ color: C.red }}>*</Text>}
        {v === undefined && <Text style={{ fontSize: 11, fontWeight: "700", color: C.muted, borderWidth: 1, borderColor: C.line, borderRadius: 4, paddingHorizontal: 6 }}>未評価</Text>}
      </View>
      {f.help && <T small muted>{f.help.ja}</T>}
      {f.type === "enum" && (
        <View style={many ? { flexDirection: "row", flexWrap: "wrap", gap: 8 } : { gap: 8 }}>
          {f.choices!.map((c) => <Choice key={String(c.value)} compact={many} img={img(`${f.id}=${c.value}`)} label={c.label.ja} sub={!many && c.score !== undefined ? `${c.score}点` : undefined} on={v === c.value} onPress={() => set(v === c.value ? undefined : c.value)} />)}
        </View>
      )}
      {f.type === "boolean" && (
        <View style={{ gap: 8 }}>{[true, false].map((b) => <Choice key={String(b)} label={b ? "はい" : "いいえ"} on={v === b} onPress={() => set(v === b ? undefined : b)} />)}</View>
      )}
      {f.type === "number" && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <TextInput
            keyboardType="decimal-pad" accessibilityLabel={f.label.ja} value={typeof v === "number" ? String(v) : ""}
            onChangeText={(t) => { const n = Number(t.replace(/[^\d.]/g, "")); set(t === "" || !Number.isFinite(n) ? undefined : n); }}
            style={{ flex: 1, minHeight: 52, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, fontSize: 20, fontWeight: "700", color: C.ink }}
          />
          <T b muted>{f.unit}</T>
        </View>
      )}
      {(f.unknownAllowed || f.naAllowed) && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {f.unknownAllowed && <Chip label="測定不能" on={v === UNKNOWN} onPress={() => set(v === UNKNOWN ? undefined : UNKNOWN)} />}
          {f.naAllowed && <Chip label="適用不可" on={v === NA} onPress={() => set(v === NA ? undefined : NA)} />}
        </View>
      )}
    </View>
  );
}

function FlowRunner({ tool }: { tool: Tool }) {
  const flow = tool.flow!;
  const [path, setPath] = useState([flow.start]);
  const node = flow.nodes.find((n) => n.id === path[path.length - 1])!;
  return (
    <View style={{ gap: 12 }}>
      {path.slice(0, -1).map((id, i) => <T key={i} small muted>{i + 1}. {flow.nodes.find((n) => n.id === id)?.text.ja}</T>)}
      {node.end ? <Level level={node.end.level}><T b>{node.end.message.ja}</T></Level> : (
        <Card>
          <T b style={{ fontSize: 18 }}>{node.text.ja}</T>
          {node.options.map((o, i) => <Choice key={i} label={o.label.ja} on={false} onPress={() => setPath([...path, o.next])} />)}
        </Card>
      )}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {path.length > 1 && <Btn style={{ flex: 1 }} title="1つ戻る" onPress={() => setPath(path.slice(0, -1))} />}
        <Btn style={{ flex: 1 }} kind="ghost" title="最初から" onPress={() => setPath([flow.start])} />
      </View>
    </View>
  );
}

export default function Assess() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tool, state } = useTool(id);
  const [values, setValues] = useState<Values>({});
  const result = useMemo(() => (tool ? evaluate(tool, values) : null), [tool, values]);
  if (!tool) return <Screen><Empty>ツールが見つかりません。</Empty></Screen>;
  if (tool.type === "FLOW" && tool.flow) {
    return (
      <Screen>
        <Stack.Screen options={{ title: splitTitle(tool.title.ja)[0] }} />
        {tool.cautions.map((c, i) => <Level key={i} level="caution">{c.ja}</Level>)}
        <FlowRunner tool={tool} />
      </Screen>
    );
  }
  if (state.expired) return <Screen><Level level="alert">コンテンツの有効期限が切れているため、計算機能を停止しています。</Level></Screen>;
  const labels = (ids: string[]) => ids.map((x) => tool.fields.find((f) => f.id === x)?.label.ja ?? x).join("、");

  return (
    <Screen>
      <Stack.Screen options={{ title: splitTitle(tool.title.ja)[0] }} />
      {tool.status === "demo" && <Level level="caution">架空のデモデータです。</Level>}
      {tool.status === "review" && <Level level="caution">確認版（監修前）：結果は原典・施設の基準と照らして確認してください。</Level>}
      {tool.type === "CALC" && tool.cautions.map((c, i) => <Level key={i} level="caution">{c.ja}</Level>)}
      {tool.fields.filter((f) => !f.showIf || values[f.showIf.fieldId] === f.showIf.equals).map((f) => <FieldInput key={f.id} tool={tool} f={f} v={values[f.id]} set={(v) => setValues((p) => ({ ...p, [f.id]: v }))} />)}

      <Card style={{ borderColor: C.ink }}>
        {result?.status === "ok" ? (
          <Level level={result.level}>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              {result.score !== undefined && <Text style={{ fontSize: 34, fontWeight: "900", color: C.ink }}>{result.score}<Text style={{ fontSize: 15 }}>点</Text></Text>}
              {result.value !== undefined && <Text style={{ fontSize: 34, fontWeight: "900", color: C.ink }}>{result.value}<Text style={{ fontSize: 15 }}>{result.unit}</Text></Text>}
              {result.label && <T b style={{ fontSize: 18 }}>{result.label}</T>}
            </View>
            {result.note && <T small>{result.note}</T>}
            {result.extras?.map((x) => <T key={x.label} small>{x.label}　<T b small>{x.value}</T></T>)}
          </Level>
        ) : result?.status === "incomplete" ? (
          <T muted>未入力：{labels(result.missing)}{"\n"}すべての必須項目が入力されるまで結果は表示しません。</T>
        ) : result?.status === "not_assessable" ? (
          <Level level="caution"><T b>評価不能の項目があります</T><T>{labels(result.unassessable)}</T><T small>測定不能・適用不可を0点として扱うことはしません。</T></Level>
        ) : result?.status === "invalid" ? (
          <Level level="alert">{result.errors.join(" / ")}</Level>
        ) : null}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Btn style={{ flex: 1 }} title="リセット" onPress={() => setValues({})} />
          <Btn style={{ flex: 1 }} kind="ghost" title="基準に戻る" onPress={() => router.back()} />
        </View>
        <T small muted>結果は保存されません。画面を離れると消えます。</T>
      </Card>
    </Screen>
  );
}
