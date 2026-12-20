import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { CameraView, useCameraPermissions } from "expo-camera";
import { File } from "expo-file-system";
import { router, useLocalSearchParams } from "expo-router";
import { useTool } from "../../../lib/content";
import { ASSETS } from "../../../content/assets";
import { C } from "../../../lib/theme";
import { Btn, Chip, Empty, Level, Screen, T } from "../../../components/ui";

// 撮影画像はアプリのキャッシュ領域に一時的に置かれるだけ。終了・裏に回る・無操作10分で削除する。
// カメラロール（写真アプリ）には書き込まない。

const IDLE_MS = 10 * 60 * 1000;
type Step = "notice" | "camera" | "compare";

function removeFile(uri: string | null) {
  if (!uri) return;
  try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* noop */ }
}

export default function Compare() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tool } = useTool(id);
  const [perm, requestPerm] = useCameraPermissions();
  const [step, setStep] = useState<Step>("notice");
  const [uri, setUri] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [refIdx, setRefIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const cam = useRef<CameraView>(null);
  const uriRef = useRef<string | null>(null);
  const { width } = useWindowDimensions();

  const discard = useCallback(() => {
    removeFile(uriRef.current);
    uriRef.current = null;
    setUri(null);
    setZoom(1);
  }, []);

  useEffect(() => () => discard(), [discard]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") { discard(); setStep("notice"); setMsg("アプリが裏に回ったため、画像を破棄しました。"); }
    });
    return () => sub.remove();
  }, [discard]);
  useEffect(() => {
    if (!uri) return;
    const t = setTimeout(() => { discard(); setStep("notice"); setMsg("一定時間操作がなかったため、画像を破棄しました。"); }, IDLE_MS);
    return () => clearTimeout(t);
  }, [uri, zoom, refIdx, discard]);

  if (!tool) return <Screen><Empty>ツールが見つかりません。</Empty></Screen>;
  const refs = tool.assets.filter((a) => a.kind !== "audio" && a.publicPath && ASSETS[a.publicPath]);
  const ref = refs[refIdx];
  const paneW = (Math.min(width, 800) - 40) / 2;

  const open = async () => {
    setMsg("");
    const p = perm?.granted ? perm : await requestPerm();
    if (!p.granted) { setMsg("カメラの使用が許可されませんでした。撮影せずに基準を確認できます。"); return; }
    setStep("camera");
  };
  const shoot = async () => {
    try {
      const pic = await cam.current?.takePictureAsync({ quality: 0.9, exif: false });
      if (!pic) return;
      discard();
      uriRef.current = pic.uri;
      setUri(pic.uri);
      setStep("compare");
    } catch { setMsg("撮影できませんでした。"); }
  };
  const finish = () => { discard(); router.back(); };

  return (
    <Screen scroll={step !== "camera"}>
      <T small muted>写真はこの画面の中だけで使い、保存・送信しません。</T>
      {!!msg && <Level level="caution">{msg}</Level>}

      {step === "notice" && (
        <View style={{ gap: 12 }}>
          <Level level="info">
            <T b>撮影の前に</T>
            <T>・施設のルールと、必要な同意を確認してください。</T>
            <T>・顔・氏名・名札・リストバンド・書類が写らないようにしてください。</T>
            <T>・写真アプリには保存しません。</T>
          </Level>
          <Btn kind="primary" title="確認した・カメラで撮影" onPress={open} />
          <Btn kind="ghost" title="撮影せずに基準を見る" onPress={finish} />
        </View>
      )}

      {step === "camera" && (
        <View style={{ flex: 1, gap: 12 }}>
          <CameraView ref={cam} facing="back" style={{ flex: 1, minHeight: 360, borderRadius: 14, overflow: "hidden" }} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Btn style={{ flex: 1 }} title="やめる" onPress={() => setStep("notice")} />
            <Btn style={{ flex: 2 }} kind="primary" title="撮影" onPress={shoot} />
          </View>
        </View>
      )}

      {step === "compare" && uri && (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[{ label: "観察画像", src: { uri } }, { label: `参照（${ref ? (ref.isPhoto ? "実写" : "模式図") : "未収録"}）`, src: ref ? ASSETS[ref.publicPath!] : null }].map((p, i) => (
              <View key={i} style={{ width: paneW, gap: 4 }}>
                <T small b muted>{p.label}</T>
                <View style={{ width: paneW, height: paneW * 1.33, overflow: "hidden", borderRadius: 12, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" }}>
                  {p.src ? <Image source={p.src} style={{ width: paneW, height: paneW * 1.33, transform: [{ scale: zoom }] }} contentFit="contain" cachePolicy="none" /> : <Text style={{ color: C.muted }}>未収録</Text>}
                </View>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <T b>拡大</T>
            {[1, 1.5, 2, 3].map((z) => <Chip key={z} label={`${z}×`} on={zoom === z} onPress={() => setZoom(z)} />)}
          </View>
          {refs.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {refs.map((a, i) => <Chip key={a.id} label={a.caption?.ja ?? a.alt.ja} on={i === refIdx} onPress={() => setRefIdx(i)} />)}
            </ScrollView>
          )}
          {tool.limits.length > 0 && <Level level="info">{tool.limits.map((l, i) => <T key={i}>{l.ja}</T>)}</Level>}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Btn style={{ flex: 1 }} title="撮り直す" onPress={() => { discard(); setStep("camera"); }} />
            {tool.fields.length > 0 && <Btn style={{ flex: 2 }} kind="primary" title="基準で評価する" onPress={() => { discard(); router.replace(`/tool/${tool.id}/assess`); }} />}
          </View>
        </View>
      )}

      <Btn kind="danger" title="写真を破棄して終了" onPress={finish} />
    </Screen>
  );
}
