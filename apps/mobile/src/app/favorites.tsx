import { Pressable, Text, View } from "react-native";
import { Link } from "expo-router";
import { useContent } from "../lib/content";
import { settings, useSettings } from "../lib/store";
import { C, R } from "../lib/theme";
import { Empty, Screen, T } from "../components/ui";

export default function Favorites() {
  const { manifest } = useContent();
  const st = useSettings();
  return (
    <Screen>
      <T small muted>保存するのはツール名だけです。</T>
      {st.favorites.length === 0 ? <Empty>ツールの画面で ☆ を押すと、ここに並びます。</Empty> : (
        <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: R, overflow: "hidden" }}>
          {st.favorites.map((id, i) => {
            const t = manifest.tools.find((x) => x.id === id);
            return (
              <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: 6, padding: 12, borderBottomWidth: i === st.favorites.length - 1 ? 0 : 1, borderBottomColor: C.line }}>
                {t ? (
                  <Link href={`/tool/${id}`} asChild><Pressable style={{ flex: 1 }}><T b>{t.title.ja}</T><T small muted>{t.summary.ja}</T></Pressable></Link>
                ) : <View style={{ flex: 1 }}><T muted>公開を終了したツール（{id}）</T></View>}
                {[["↑", () => settings.moveFavorite(id, -1), "上へ"], ["↓", () => settings.moveFavorite(id, 1), "下へ"], ["×", () => settings.toggleFavorite(id), "削除"]].map(([ch, fn, label]) => (
                  <Pressable key={label as string} onPress={fn as () => void} accessibilityLabel={label as string} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.line, borderRadius: 12 }}>
                    <Text style={{ fontSize: 18, color: C.ink }}>{ch as string}</Text>
                  </Pressable>
                ))}
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
