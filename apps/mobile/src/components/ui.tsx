import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle, type StyleProp } from "react-native";
import { Link, router } from "expo-router";
import type { ReactNode } from "react";
import type { Tool } from "@carescale/schema";
import { CATEGORY_LABEL, ROLE_LABEL, TYPE_LABEL, splitTitle } from "@carescale/schema";
import { C, R } from "../lib/theme";
import { Image } from "expo-image";
import { CAT } from "../content/cat";
import { settings, useSettings, type RoleSetting } from "../lib/store";

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  if (!scroll) return <View style={s.screen}>{children}</View>;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.white }} contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function T({ children, style, b, small, muted }: { children: ReactNode; style?: object; b?: boolean; small?: boolean; muted?: boolean }) {
  return (
    <Text style={[{ color: muted ? C.muted : C.ink, fontSize: small ? 14 : 16, lineHeight: small ? 21 : 25 }, b && { fontWeight: "700" }, style]}>
      {children}
    </Text>
  );
}

export function H({ children }: { children: ReactNode }) {
  return <Text style={s.h}>{children}</Text>;
}

export function Btn({ title, onPress, kind = "default", disabled, style }: { title: string; onPress: () => void; kind?: "primary" | "default" | "ghost" | "danger"; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, kind === "primary" && s.btnPrimary, kind === "ghost" && s.btnGhost, kind === "danger" && s.btnDanger, (pressed || disabled) && { opacity: disabled ? 0.4 : 0.8 }, style]}
    >
      <Text style={[s.btnT, kind === "primary" && { color: C.white }, kind === "danger" && { color: C.redD }]}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

const LV = {
  info: { bg: C.blueBg, line: C.blueLine, mark: C.blue, ch: "i", word: "参考" },
  caution: { bg: C.amberBg, line: C.amberLine, mark: C.amber, ch: "△", word: "注意" },
  alert: { bg: C.dangerBg, line: C.dangerLine, mark: C.danger, ch: "！", word: "要確認" },
};
export function Level({ level = "info", children }: { level?: "info" | "caution" | "alert"; children: ReactNode }) {
  const l = LV[level];
  return (
    <View style={[s.level, { backgroundColor: C.white, borderColor: C.line, borderLeftWidth: 4, borderLeftColor: l.mark }]} accessible accessibilityLabel={l.word}>
      <View style={[s.mark, { backgroundColor: l.mark }]}><Text style={{ color: C.white, fontWeight: "900", fontSize: 12 }}>{l.ch}</Text></View>
      <View style={{ flex: 1, gap: 4 }}>{typeof children === "string" ? <T>{children}</T> : children}</View>
    </View>
  );
}

/** 確認版・デモの表示（色付きの帯ではなく、小さなタグ＋1行） */
export function StatusNote({ status, text }: { status: string; text?: string }) {
  if (status !== "review" && status !== "demo") return null;
  return (
    <Text style={{ fontSize: 13, lineHeight: 20, color: C.muted }}>
      <Text style={{ color: C.redD, fontWeight: "800" }}>{status === "demo" ? "［デモ］ " : "［確認版］ "}</Text>
      {text ?? (status === "demo" ? "架空のデモデータです。実際の評価には使用できません。" : "監修前の内容です。原典・施設の基準と照らして使ってください。")}
    </Text>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.chip, on && s.chipOn]}>
      <Text style={[{ fontWeight: "700", fontSize: 14, color: C.ink }, on && { color: C.redD }]}>{label}</Text>
    </Pressable>
  );
}

const ROLES: { v: RoleSetting; label: string }[] = [{ v: "", label: "全職種" }, { v: "care", label: "介護" }, { v: "nurse", label: "看護" }, { v: "ems", label: "救急" }];
export function RoleFilter() {
  const st = useSettings();
  return (
    <View style={s.seg} accessibilityRole="radiogroup">
      {ROLES.map((r) => (
        <Pressable key={r.v} accessibilityRole="radio" accessibilityState={{ checked: st.role === r.v }} onPress={() => settings.setRole(r.v)} style={[s.segB, st.role === r.v && s.segOn]}>
          <Text style={{ fontWeight: "700", fontSize: 15, color: st.role === r.v ? C.ink : C.muted }}>{r.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function ToolRow({ tool, last }: { tool: Tool; last?: boolean }) {
  return (
    <Link href={`/tool/${tool.id}`} asChild>
      <Pressable style={StyleSheet.flatten([s.row, last && { borderBottomWidth: 0 }])} accessibilityRole="link">
        <View style={s.glyph}><Image source={CAT[tool.icon ?? CATEGORY_LABEL[tool.category].icon]} style={{ width: 28, height: 28 }} contentFit="contain" /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <T b>{splitTitle(tool.title.ja)[0]}</T>
          {splitTitle(tool.title.ja)[1] ? <T small style={{ color: C.ink, opacity: 0.72 }}>{splitTitle(tool.title.ja)[1]}</T> : null}
          <T small muted>{tool.summary.ja}</T>
          <View style={{ flexDirection: "row", gap: 4, marginTop: 2, flexWrap: "wrap" }}>
            <Text style={s.meta}>{TYPE_LABEL[tool.type]}</Text>
            {tool.roles.map((r) => <Text key={r} style={[s.meta, { backgroundColor: C.surface }]}>{ROLE_LABEL[r]}</Text>)}
          </View>
        </View>
        <Text style={{ color: C.muted, fontSize: 24 }}>›</Text>
      </Pressable>
    </Link>
  );
}

export function List({ tools }: { tools: Tool[] }) {
  return <View style={s.list}>{tools.map((t, i) => <ToolRow key={t.id} tool={t} last={i === tools.length - 1} />)}</View>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <View style={s.empty}><T muted style={{ textAlign: "center" }}>{children}</T></View>;
}

export function FavButton({ id }: { id: string }) {
  const st = useSettings();
  const on = st.favorites.includes(id);
  return (
    <Pressable onPress={() => settings.toggleFavorite(id)} accessibilityRole="button" accessibilityLabel={on ? "お気に入りから外す" : "お気に入りに追加"} hitSlop={10} style={{ padding: 6 }}>
      <Text style={{ fontSize: 24, color: on ? C.red : C.ink }}>{on ? "★" : "☆"}</Text>
    </Pressable>
  );
}

export const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

export const s = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 48, gap: 16, backgroundColor: C.white, flexGrow: 1 },
  h: { fontSize: 18, fontWeight: "700", color: C.ink },
  btn: { minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  btnPrimary: { backgroundColor: C.red, borderColor: C.red },
  btnGhost: { backgroundColor: C.surface, borderColor: C.surface },
  btnDanger: { borderColor: C.red },
  btnT: { fontWeight: "700", fontSize: 16, color: C.ink },
  card: { borderWidth: 1, borderColor: C.line, borderRadius: R, padding: 16, gap: 8, backgroundColor: C.white },
  level: { flexDirection: "row", gap: 10, borderWidth: 1, borderRadius: 12, padding: 12 },
  mark: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 1 },
  chip: { borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 14, minHeight: 40, justifyContent: "center", backgroundColor: C.white },
  chipOn: { borderColor: C.red, backgroundColor: C.redBg },
  seg: { flexDirection: "row", backgroundColor: C.surface, borderRadius: 12, padding: 4, gap: 4 },
  segB: { flex: 1, minHeight: 40, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: C.white, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  list: { borderWidth: 1, borderColor: C.line, borderRadius: R, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderBottomWidth: 1, borderBottomColor: C.line, minHeight: 64, backgroundColor: C.white },
  glyph: { width: 40, height: 40, borderRadius: 10, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  meta: { fontSize: 11, fontWeight: "700", color: C.muted, borderWidth: 1, borderColor: C.line, borderRadius: 4, paddingHorizontal: 6, overflow: "hidden" },
  empty: { borderWidth: 1, borderStyle: "dashed", borderColor: C.line, borderRadius: R, padding: 32 },
});
