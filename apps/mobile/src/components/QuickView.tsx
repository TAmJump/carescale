import { Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import type { Tool } from "@carescale/schema";
import { ASSETS } from "../content/assets";
import { C } from "../lib/theme";
import { T } from "./ui";

// 早見表（v1.1）：入力なしで見比べる表示。Web版と同じデータ定義を使う。
export default function QuickView({ tool }: { tool: Tool }) {
  const { width, height } = useWindowDimensions();
  const qv = tool.quickView;
  const type = qv?.enabled ? qv.type : tool.table ? "table" : "none";
  const cell = { borderWidth: 1, borderColor: C.line, padding: 8 } as const;

  if (type === "table" && tool.table) {
    const rows = [tool.table.columns.map((c) => c.ja), ...tool.table.rows];
    return (
      <View style={{ borderWidth: 1, borderColor: C.line }}>
        {rows.map((r, i) => (
          <View key={i} style={{ flexDirection: "row", backgroundColor: i === 0 ? C.surface : C.white }}>
            {r.map((c, j) => <Text key={j} style={[cell, { flex: 1, fontWeight: i === 0 || j === 0 ? "700" : "400", color: C.ink, fontSize: 15 }]}>{c}</Text>)}
          </View>
        ))}
      </View>
    );
  }
  if (type === "fields") {
    const bands = tool.formula.kind === "sum" || tool.formula.kind === "named" ? tool.formula.bands : [];
    return (
      <View style={{ gap: 10 }}>
        {tool.fields.map((f) => (
          <View key={f.id} style={{ gap: 3 }}>
            <Text style={{ fontWeight: "700", color: C.ink, fontSize: 15 }}>{f.label.ja}{f.showIf ? "（該当時）" : ""}</Text>
            {f.choices?.map((c) => (
              <Text key={String(c.value)} style={{ borderLeftWidth: 3, borderLeftColor: C.line, paddingLeft: 8, color: C.ink, fontSize: 14 }}>
                {c.label.ja}{c.score !== undefined && !c.label.ja.startsWith(String(c.score)) && !c.label.ja.startsWith("+" + c.score) ? `（${c.score}点）` : ""}
              </Text>
            ))}
          </View>
        ))}
        {bands.map((b, i) => <T key={i} style={{ color: b.level === "alert" ? C.red : C.ink }}>{b.level === "alert" ? "！" : b.level === "caution" ? "△" : "・"}{b.label.ja}</T>)}
        {tool.observationPoints.map((p, i) => <T key={"o" + i} style={{ color: C.muted }}>・{p.ja}</T>)}
      </View>
    );
  }
  if (type === "flow" && tool.flow) {
    return (
      <View style={{ gap: 6 }}>
        {tool.flow.nodes.filter((n) => !n.end).map((n, i) => <T key={n.id}>{i + 1}. {n.text.ja}</T>)}
      </View>
    );
  }
  if (type === "scale") {
    const f = tool.fields[0];
    const bands = tool.formula.kind === "sum" ? tool.formula.bands : [];
    return (
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", gap: 3 }}>
          {f?.choices?.map((c) => {
            const v = typeof c.score === "number" ? c.score : Number(c.value);
            const b = bands.find((x) => (x.min === undefined || v >= x.min) && (x.max === undefined || v <= x.max));
            return <Text key={String(c.value)} style={[cell, { flex: 1, textAlign: "center", borderRadius: 6, fontWeight: "700", color: C.ink, backgroundColor: b?.level === "alert" ? C.redBg : b?.level === "caution" ? C.amberBg : C.white, paddingHorizontal: 0 }]}>{c.label.ja}</Text>;
          })}
        </View>
        {bands.map((b, i) => <T key={i} small>{b.level === "alert" ? "！" : b.level === "caution" ? "△" : "i"}　{b.min ?? ""}〜{b.max ?? ""}：{b.label.ja}</T>)}
      </View>
    );
  }
  if (type === "steps" && qv) {
    return <View style={{ gap: 6 }}>{qv.panels.map((p, i) => <View key={i} style={[cell, { borderRadius: 10, flexDirection: "row", gap: 10 }]}><T b>{p.label.ja}</T>{p.note && <T small muted>{p.note.ja}</T>}</View>)}</View>;
  }
  if ((type === "visual-grid" || type === "placeholder") && qv) {
    const landscape = width > height || width >= 600;
    const cols = qv.panels.length <= 3 ? qv.panels.length : landscape ? 4 : 2;
    const w = Math.floor((Math.min(width, 700) - 32 - 32 - 6 - 8 * (cols - 1)) / cols);
    const assets = Object.fromEntries(tool.assets.map((a) => [a.id, a]));
    return (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {qv.panels.map((p, i) => {
          const a = p.assetId ? assets[p.assetId] : undefined;
          const src = a?.publicPath ? ASSETS[a.publicPath] : undefined;
          return (
            <View key={i} style={{ width: w, gap: 4 }}>
              {src ? <Image source={src} style={{ width: w, height: w, borderRadius: 6, backgroundColor: C.white, borderWidth: a!.frameEmbedded === false ? 2 : 0, borderColor: C.brand }} contentFit="contain" accessibilityLabel={a!.alt.ja} />
                : <View style={{ width: w, height: w * 0.67, borderRadius: 8, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" }}><T small muted>図版欄</T></View>}
              <Text style={{ textAlign: "center", fontSize: 15, lineHeight: 21, fontWeight: "600", color: C.ink }}>{p.label.ja}</Text>
            </View>
          );
        })}
      </View>
    );
  }
  const f = tool.fields.find((x) => x.type === "enum");
  if (f?.choices) return <View style={{ gap: 6 }}>{f.choices.map((c) => <View key={String(c.value)} style={[cell, { borderRadius: 10 }]}><T b>{c.label.ja}{c.score !== undefined ? `　${c.score}点` : ""}</T></View>)}</View>;
  return <T muted>{tool.summary.ja}</T>;
}
