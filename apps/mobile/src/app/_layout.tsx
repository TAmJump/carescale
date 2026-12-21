import { Stack, Link } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { C } from "../lib/theme";
import { useContent } from "../lib/content";

function Logo() {
  const { manifest } = useContent();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Text style={{ fontWeight: "900", fontSize: 20, letterSpacing: -0.8, color: C.ink }}>
        CARE <Text style={{ color: C.red }}>SCALE.</Text>
      </Text>
      {manifest.mode === "demo" && (
        <Text style={{ fontSize: 11, fontWeight: "700", color: C.red, borderWidth: 1, borderColor: C.red, borderRadius: 999, paddingHorizontal: 8 }}>確認版</Text>
      )}
    </View>
  );
}

function HeaderIcons() {
  return (
    <View style={{ flexDirection: "row", gap: 4 }}>
      {[["/favorites", "☆", "お気に入り"], ["/settings", "⚙", "設定"], ["/about", "?", "このアプリについて"]].map(([href, ch, label]) => (
        <Link key={href} href={href as never} asChild>
          <Pressable accessibilityLabel={label} hitSlop={8} style={{ paddingHorizontal: 8, paddingVertical: 4 }}>
            <Text style={{ fontSize: 20, color: C.ink }}>{ch}</Text>
          </Pressable>
        </Link>
      ))}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTintColor: C.ink,
          headerStyle: { backgroundColor: C.white },
          headerShadowVisible: true,
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: C.white },
        }}
      >
        <Stack.Screen name="index" options={{ headerTitle: () => <Logo />, title: "CARE SCALE", headerRight: () => <HeaderIcons /> }} />
        <Stack.Screen name="search" options={{ title: "検索" }} />
        <Stack.Screen name="favorites" options={{ title: "お気に入り" }} />
        <Stack.Screen name="settings" options={{ title: "設定" }} />
        <Stack.Screen name="about" options={{ title: "このアプリについて" }} />
        <Stack.Screen name="tool/[id]/compare" options={{ title: "画像比較" }} />
      </Stack>
    </SafeAreaProvider>
  );
}
