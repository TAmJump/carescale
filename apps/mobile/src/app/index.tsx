import { useState } from "react";
import { Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Link, router } from "expo-router";
import { CATEGORY_LABEL, SHORTCUTS, HOME_ICON } from "@carescale/schema";
import { useContent } from "../lib/content";
import { useSettings } from "../lib/store";
import { C, R } from "../lib/theme";
import { Image } from "expo-image";
import { ASSETS } from "../content/assets";
import { CAT } from "../content/cat";
import { H, List, RoleFilter, Screen, T } from "../components/ui";

const QC = ["#e8577e", "#6b9ac4", "#4caf8e", "#9a7cc9", "#e2a04f", "#5b8bd0"];
const CATBG: Record<string, string> = { excretion: "#eef5fb", circulation: "#eef8f3", neuro: "#f3eefa", lab: "#fdf3ea", rehab: "#eef3f7", nutrition: "#fdf8ea", special: "#f4f0fb", emergency: "#fdf0f0" };

export default function Home() {
  const { manifest } = useContent();
  const st = useSettings();
  const [q, setQ] = useState("");
  const { width } = useWindowDimensions();
  const cols = width >= 768 ? 4 : 2;
  const visible = manifest.tools.filter((t) => !st.role || t.roles.includes(st.role as never));
  const favs = st.favorites.map((id) => manifest.tools.find((t) => t.id === id)).filter((t) => !!t);

  return (
    <Screen>
      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: 14, paddingHorizontal: 14, minHeight: 52, gap: 8 }}>
        <Text style={{ color: C.muted, fontSize: 18 }}>⌕</Text>
        <TextInput
          value={q} onChangeText={setQ} placeholder="褥瘡、便、瞳孔、心電図…" placeholderTextColor={C.muted}
          returnKeyType="search" onSubmitEditing={() => router.push({ pathname: "/search", params: { q } })}
          accessibilityLabel="評価ツールを検索" autoCorrect={false} style={{ flex: 1, fontSize: 17, color: C.ink, minHeight: 44 }}
        />
      </View>
      <RoleFilter />
      <H>すぐに確認</H>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {SHORTCUTS.map((sc, i) => {
          const t = sc.ids.map((id) => manifest.tools.find((x) => x.id === id)).find(Boolean);
          return (
            <Pressable key={sc.key} disabled={!t} onPress={() => t && router.push(`/tool/${t.id}`)} style={{ width: cols >= 3 ? "32%" : "48.5%", minHeight: 52, borderWidth: 1, borderColor: C.line, borderLeftWidth: 4, borderLeftColor: QC[i % QC.length], borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, opacity: t ? 1 : 0.5 }}>
              <T b style={{ fontSize: 15 }}>{sc.label}</T>
              <Text style={{ color: C.muted, fontSize: 18 }}>{t ? "›" : ""}</Text>
            </Pressable>
          );
        })}
      </View>
      <H>カテゴリから探す</H>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {Object.entries(CATEGORY_LABEL).map(([id, c]) => {
          const n = visible.filter((t) => t.category === id).length;
          return (
            <Link key={id} href={`/category/${id}`} asChild>
              <Pressable style={{ width: cols >= 3 ? "32%" : "48.5%", minHeight: 96, borderWidth: 1, borderColor: C.line, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12, gap: 6, opacity: n ? 1 : 0.5 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T b style={{ fontSize: 15 }}>{c.ja}</T>
                  <T small muted>{n ? `${n}件` : "準備中"}</T>
                </View>
                <View style={{ width: 68, height: 68, borderRadius: 14, overflow: "hidden", backgroundColor: CATBG[id] ?? "#fdf0f4" }}>
                  <Image source={(HOME_ICON[id] && ASSETS[HOME_ICON[id]]) || CAT[c.icon]} style={{ width: 68, height: 68, transform: [{ scale: 1.14 }] }} contentFit="cover" />
                </View>
              </Pressable>
            </Link>
          );
        })}
      </View>
      {favs.length > 0 && (<><H>お気に入り</H><List tools={favs} /></>)}
      {manifest.mode === "demo" && (
        <View style={{ borderLeftWidth: 3, borderLeftColor: C.red, paddingLeft: 12 }}>
          <T small muted>確認版：収録している評価基準は、医療監修と利用許諾の手続き前の内容です。正式版では監修・許諾が済んだものから順に公開します。</T>
        </View>
      )}
    </Screen>
  );
}
