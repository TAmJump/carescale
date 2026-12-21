import { useState, useSyncExternalStore } from "react";
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import type { Tool } from "@carescale/schema";
import { ASSETS } from "../content/assets";
import { C } from "../lib/theme";
import { Btn, Card, Chip, Level, T } from "./ui";

type Asset = Tool["assets"][number];

// 対象選択（v4.0）：メモリのみ。アプリを閉じると消える。
type Target = { age: number | null; sex: "female" | "male" | "unspecified"; skin: "1" | "2" | "3" | "4" | "unspecified" };
let state: Target = { age: null, sex: "unspecified", skin: "unspecified" };
const subs = new Set<() => void>();
const setT = (p: Partial<Target>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
const useT = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state);
const AGES = [["0〜5歳", 3, "infant"], ["6〜12歳", 9, "child"], ["13〜19歳", 16, "teen"], ["20〜39歳", 30, "young_adult"], ["40〜64歳", 52, "middle_age"], ["65歳以上", 75, "senior"]] as const;
const SKIN = [["1", "明るい"], ["2", "やや明るい"], ["3", "やや濃い"], ["4", "濃い"]] as const;
const src = (p: string) => ASSETS[p];

export function TargetPicker({ tool }: { tool: Tool }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { width } = useWindowDimensions();
  const skin = tool.gallery.some((g) => g.skinFilter);
  if (!skin && !tool.ageRange) return null;
  const tw = (Math.min(width, 700) - 32 - 32 - 16) / 3;
  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: "row", alignItems: "center", minHeight: 44, gap: 8 }}>
        <T b>対象を選ぶ</T><T small muted style={{ flex: 1, textAlign: "right" }}>任意・保存しません</T><T>{open ? "▲" : "▼"}</T>
      </Pressable>
      {open && (
        <View style={{ gap: 10 }}>
          <T small muted>選んだ内容は保存しません。見た目から人種・病気・体型の優劣を推定するものではありません。</T>
          {tool.ageRange && (
            <View style={{ gap: 6 }}>
              <T b>年齢</T>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {AGES.map(([l, rep, p]) => {
                  const on = t.age === rep;
                  const pic = t.sex !== "unspecified" ? src(`/img/v4/age_${t.sex}_${p}.webp`) : undefined;
                  return (
                    <Pressable key={l} onPress={() => setT({ age: on ? null : rep })} accessibilityRole="button" accessibilityState={{ selected: on }}
                      style={{ width: tw, alignItems: "center", padding: 6, borderRadius: 12, borderWidth: on ? 2 : 1, borderColor: on ? C.red : C.line, backgroundColor: on ? C.redBg : C.white }}>
                      {pic && <Image source={pic} style={{ width: tw - 24, height: tw - 24 }} contentFit="contain" />}
                      <Text style={{ fontWeight: "700", color: C.ink }}>{l}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {([["female", "女性"], ["male", "男性"], ["unspecified", "指定なし"]] as const).map(([v, l]) => <Chip key={v} label={l} on={t.sex === v} onPress={() => setT({ sex: v })} />)}
              </View>
            </View>
          )}
          {skin && (
            <View style={{ gap: 6 }}>
              <T b>肌の色（参照画像の切り替え）</T>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {SKIN.map(([v, l]) => {
                  const on = t.skin === v;
                  return (
                    <Pressable key={v} onPress={() => setT({ skin: on ? "unspecified" : v })} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={l + "肌色"}
                      style={{ flex: 1, alignItems: "center", padding: 4, borderRadius: 12, borderWidth: on ? 2 : 1, borderColor: on ? C.red : C.line }}>
                      <Image source={src(`/img/v4/skin_tone_${v}.webp`)} style={{ width: "100%", aspectRatio: 1 }} contentFit="contain" />
                      <Text style={{ fontSize: 12, fontWeight: "700", color: C.ink }}>{l}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
          <Btn title="選択をリセット" onPress={() => setT({ age: null, sex: "unspecified", skin: "unspecified" })} />
        </View>
      )}
    </Card>
  );
}

export function AgeNotice({ tool }: { tool: Tool }) {
  const t = useT();
  const r = tool.ageRange;
  if (!r || t.age === null) return null;
  const out = (r.min !== undefined && t.age < r.min) || (r.max !== undefined && t.age > r.max);
  return out ? <Level level="caution"><T b>選んだ年齢はこの尺度の対象外です。</T>{r.note.ja}</Level> : null;
}

// 画像直下に日本語ラベル。PNG 内に四角枠があるので枠を重ねない（frameEmbedded=false のみ枠を付ける）
export function FigCell({ a, w, on, onPress }: { a: Asset; w: number; on?: boolean; onPress?: () => void }) {
  const img = <Image source={src(a.publicPath!)} style={{ width: w, height: w, borderRadius: 6, borderWidth: a.frameEmbedded === false ? 2 : 0, borderColor: C.brand, backgroundColor: C.white }} contentFit="contain" accessibilityLabel={a.alt.ja} />;
  return (
    <View style={{ width: w, gap: 4 }}>
      {onPress ? (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }} accessibilityLabel={a.caption?.ja ?? a.alt.ja}
          style={{ borderRadius: 8, borderWidth: 3, borderColor: on ? C.red : "transparent" }}>
          {img}
          {on && <View style={{ position: "absolute", top: 4, right: 4, width: 26, height: 26, borderRadius: 13, backgroundColor: C.red, alignItems: "center", justifyContent: "center" }}><Text style={{ color: C.white, fontWeight: "900" }}>✓</Text></View>}
        </Pressable>
      ) : img}
      <Text style={{ fontSize: 15, lineHeight: 21, textAlign: "center", fontWeight: "600", color: C.ink }}>{a.caption?.ja ?? a.alt.ja}</Text>
    </View>
  );
}

export default function Gallery({ tool, position }: { tool: Tool; position: "first" | "after" }) {
  const t = useT();
  const { width, height } = useWindowDimensions();
  const [sel, setSel] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const sections = tool.gallery.filter((g) => g.position === position);
  if (!sections.length) return null;
  const byId = Object.fromEntries(tool.assets.map((a) => [a.id, a]));
  const cols = width > height || width >= 600 ? 4 : 2;
  const w = Math.floor((Math.min(width, 900) - 32 - 32 - 6 - 10 * (cols - 1) - 6 * cols) / cols);
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s.slice(-1), id]));
  return (
    <>
      {sections.map((g, gi) => {
        let list = g.assetIds.map((id) => byId[id]).filter((a) => a?.publicPath && src(a.publicPath)) as Asset[];
        if (g.skinFilter && t.skin !== "unspecified") list = list.filter((a) => !a.skinTone || a.skinTone === t.skin);
        return (
          <Card key={gi}>
            <T b muted>{g.title.ja}</T>
            {list.length ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {list.map((a) => <FigCell key={a.id} a={a} w={w} on={sel.includes(a.id)} onPress={() => toggle(a.id)} />)}
              </View>
            ) : <T small muted>該当する比較画像は準備中です。正式資料を確認してください。</T>}
            {g.note && <T small muted>{g.note.ja}</T>}
          </Card>
        );
      })}
      {sel.length > 0 && <Btn kind="primary" title={sel.length === 2 ? "選んだ2枚を並べて比較" : "選んだ画像を拡大"} onPress={() => setOpen(true)} />}
      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: C.white, paddingTop: 50, paddingHorizontal: 12 }}>
          <ScrollView maximumZoomScale={4} minimumZoomScale={1} contentContainerStyle={{ gap: 16, flexDirection: width > height ? "row" : "column" }}>
            {sel.map((id) => byId[id]).filter(Boolean).map((a) => (
              <View key={a!.id} style={{ flex: 1, alignItems: "center", gap: 6 }}>
                <Image source={src(a!.publicPath!)} style={{ width: "100%", aspectRatio: 1, borderWidth: a!.frameEmbedded === false ? 2 : 0, borderColor: C.brand }} contentFit="contain" accessibilityLabel={a!.alt.ja} />
                <Text style={{ fontSize: 17, fontWeight: "700", color: C.ink }}>{a!.caption?.ja}</Text>
              </View>
            ))}
          </ScrollView>
          <T small muted style={{ textAlign: "center" }}>生成イラスト・医療監修前。図だけで判定しないでください。</T>
          <View style={{ padding: 16, paddingBottom: 40, gap: 8 }}>
            <Btn title="閉じる" onPress={() => setOpen(false)} />
            <Btn title="選択を解除して閉じる" onPress={() => { setSel([]); setOpen(false); }} />
          </View>
        </View>
      </Modal>
    </>
  );
}
