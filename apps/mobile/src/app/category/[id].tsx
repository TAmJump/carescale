import { Stack, useLocalSearchParams } from "expo-router";
import { CATEGORY_LABEL } from "@carescale/schema";
import { useContent } from "../../lib/content";
import { useSettings } from "../../lib/store";
import { Empty, List, RoleFilter, Screen } from "../../components/ui";

export default function Category() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { manifest } = useContent();
  const st = useSettings();
  const cat = CATEGORY_LABEL[id as keyof typeof CATEGORY_LABEL];
  const tools = manifest.tools.filter((t) => t.category === id && (!st.role || t.roles.includes(st.role as never)));
  return (
    <Screen>
      <Stack.Screen options={{ title: cat?.ja ?? "カテゴリ" }} />
      <RoleFilter />
      {tools.length === 0 ? <Empty>このカテゴリの公開ツールは準備中です。</Empty> : <List tools={tools} />}
    </Screen>
  );
}
