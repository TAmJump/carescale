import { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { searchTools } from "@carescale/core";
import { CATEGORY_LABEL } from "@carescale/schema";
import { useContent } from "../lib/content";
import { useSettings } from "../lib/store";
import { C } from "../lib/theme";
import { Chip, Empty, List, RoleFilter, Screen, T } from "../components/ui";

export default function Search() {
  const p = useLocalSearchParams<{ q?: string }>();
  const [q, setQ] = useState(p.q ?? "");
  const [cat, setCat] = useState("");
  const { manifest } = useContent();
  const st = useSettings();
  const results = searchTools(manifest.tools, q, { role: st.role || undefined, category: cat || undefined });
  return (
    <Screen>
      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: 14, paddingHorizontal: 14, minHeight: 52, gap: 8 }}>
        <Text style={{ color: C.muted, fontSize: 18 }}>⌕</Text>
        <TextInput autoFocus value={q} onChangeText={setQ} placeholder="ツール名・略語・英語で検索" placeholderTextColor={C.muted} autoCorrect={false} accessibilityLabel="評価ツールを検索" style={{ flex: 1, fontSize: 17, color: C.ink, minHeight: 44 }} />
      </View>
      <T small muted>検索できるのはツール名だけです。患者さんの名前や情報は入力しないでください。</T>
      <RoleFilter />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label="すべて" on={!cat} onPress={() => setCat("")} />
        {Object.entries(CATEGORY_LABEL).map(([id, c]) => <Chip key={id} label={c.ja} on={cat === id} onPress={() => setCat(id)} />)}
      </ScrollView>
      {results.length === 0 ? <Empty>該当する公開ツールはありません。</Empty> : <List tools={results} />}
    </Screen>
  );
}
