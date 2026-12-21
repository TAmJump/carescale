import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, Text, View, useWindowDimensions, type GestureResponderEvent } from "react-native";
import { Image } from "expo-image";
import { CameraView, useCameraPermissions } from "expo-camera";
import { File } from "expo-file-system";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { measureWithDepth, measureWound, type MeasureResult, type Pt } from "@carescale/core";
import { useTool } from "../../../lib/content";
import { C } from "../../../lib/theme";
import { Btn, Card, Empty, Level, Screen, T } from "../../../components/ui";
import { DepthCameraView, decodeBase64, depthSupported, type DepthCapture, type DepthViewHandle } from "../../../../modules/sy-depth";

// v4.0 大きさの計測（試作・推定値）
// ・LiDAR 搭載 iPhone/iPad：奥行きセンサーで3次元に戻して測る（マーカー不要）
// ・それ以外：校正マーカーの四隅から平面補正して測る
// 画像・深度・座標・結果は保存も送信もしない。終了・裏に回る・無操作10分で破棄する。深さ・ポケットは測らない。
const IDLE_MS = 10 * 60 * 1000;
const CORNERS = ["左上", "右上", "右下", "左下"];
type Shot = { uri: string; w: number; h: number; file?: string; depth?: DepthCapture };

function removeFile(uri?: string) { if (!uri) return; try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* noop */ } }

export default function Measure() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tool } = useTool(id);
  const lidar = !!DepthCameraView && depthSupported();
  const [mode, setMode] = useState<"lidar" | "marker">(lidar ? "lidar" : "marker");
  const [perm, requestPerm] = useCameraPermissions();
  const [agreed, setAgreed] = useState(false);
  const [shot, setShot] = useState<Shot | null>(null);
  const [marker, setMarker] = useState<Pt[]>([]);
  const [outline, setOutline] = useState<Pt[]>([]);
  const [reviewed, setReviewed] = useState(false);
  const [mm, setMm] = useState(50);
  const [dist, setDist] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const depthRef = useRef<DepthViewHandle>(null);
  const cam = useRef<CameraView>(null);
  const shotRef = useRef<Shot | null>(null);
  const { width } = useWindowDimensions();

  const discard = useCallback(() => {
    removeFile(shotRef.current?.file); shotRef.current = null;
    setShot(null); setMarker([]); setOutline([]); setReviewed(false);
  }, []);
  useEffect(() => () => { discard(); depthRef.current?.stop().catch(() => {}); }, [discard]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s !== "active") { discard(); setMsg("アプリが裏に回ったため、画像を破棄しました。"); } });
    return () => sub.remove();
  }, [discard]);
  useEffect(() => {
    if (!shot) return;
    const t = setTimeout(() => { discard(); setMsg("一定時間操作がなかったため、画像を破棄しました。"); }, IDLE_MS);
    return () => clearTimeout(t);
  }, [shot, outline, marker, discard]);

  if (!tool || !tool.permissions.measureLocal) return <Screen><Empty>このツールでは計測できません。</Empty></Screen>;

  const viewW = Math.min(width, 700) - 32;
  const takeLidar = async () => {
    try {
      const d = await depthRef.current!.capture();
      const s: Shot = { uri: `data:image/jpeg;base64,${d.image}`, w: d.displayRotation === 90 ? d.imageHeight : d.imageWidth, h: d.displayRotation === 90 ? d.imageWidth : d.imageHeight, depth: d };
      shotRef.current = s; setShot(s); setMsg("");
    } catch (e) { setMsg(String((e as Error).message ?? e)); }
  };
  const takeMarker = async () => {
    try {
      const p = await cam.current?.takePictureAsync({ quality: 0.85, exif: false });
      if (!p) return;
      const s: Shot = { uri: p.uri, w: p.width, h: p.height, file: p.uri };
      shotRef.current = s; setShot(s); setMsg("");
    } catch { setMsg("撮影できませんでした。"); }
  };

  const onTap = (e: GestureResponderEvent) => {
    if (!shot) return;
    const scale = shot.w / viewW;
    const p = { x: e.nativeEvent.locationX * scale, y: e.nativeEvent.locationY * scale };
    setReviewed(false);
    if (mode === "marker" && marker.length < 4) setMarker([...marker, p]); else setOutline([...outline, p]);
  };
  const undo = () => { setReviewed(false); if (outline.length) setOutline(outline.slice(0, -1)); else setMarker(marker.slice(0, -1)); };

  let res: MeasureResult | null = null;
  if (shot && outline.length >= 3) {
    if (mode === "lidar" && shot.depth) {
      const d = shot.depth;
      const depthBytes = decodeBase64(d.depth);
      res = measureWithDepth({
        frame: {
          imageW: d.imageWidth, imageH: d.imageHeight, depthW: d.depthWidth, depthH: d.depthHeight,
          depth: new Float32Array(depthBytes.buffer, depthBytes.byteOffset, d.depthWidth * d.depthHeight),
          confidence: d.confidence ? decodeBase64(d.confidence) : undefined,
          fx: d.fx, fy: d.fy, cx: d.cx, cy: d.cy,
        },
        outlinePx: outline, displayRotation: d.displayRotation, boundaryReviewed: reviewed,
      });
    } else if (marker.length === 4) {
      res = measureWound({ markerPx: marker, markerMm: { w: mm, h: mm }, outlinePx: outline, boundaryReviewed: reviewed });
    }
  }
  const viewH = shot ? (viewW * shot.h) / shot.w : (viewW * 4) / 3;
  const k = shot ? viewW / shot.w : 1;
  const dot = (p: Pt, color: string, key: string, label?: string) => (
    <View key={key} pointerEvents="none" style={{ position: "absolute", left: p.x * k - 7, top: p.y * k - 7, width: 14, height: 14, borderRadius: 7, backgroundColor: color, borderWidth: 2, borderColor: C.white, alignItems: "center", justifyContent: "center" }}>
      {label ? <Text style={{ position: "absolute", left: 14, top: -6, color, fontWeight: "800" }}>{label}</Text> : null}
    </View>
  );
  const step = !shot ? "" : mode === "marker" && marker.length < 4 ? `① 基準マーカーの「${CORNERS[marker.length]}」をタップ（${marker.length}/4）` : `${mode === "marker" ? "②" : "①"} 測る部分の輪郭に沿って周りをタップ（${outline.length}点）`;

  return (
    <Screen>
      <Stack.Screen options={{ title: "大きさを測る（試作）" }} />
      <Level level="caution"><T b>推定・要確認。</T>{mode === "lidar" ? "奥行きセンサーで表面の大きさを推定します。" : "校正マーカーから平面上の大きさを推定します。"}曲面・深さ・ポケットは測れません。画像も結果も保存しません。</Level>
      {lidar && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Btn title="奥行きセンサー" kind={mode === "lidar" ? "primary" : "default"} onPress={() => { discard(); setMode("lidar"); }} style={{ flex: 1 }} />
          <Btn title="校正マーカー" kind={mode === "marker" ? "primary" : "default"} onPress={() => { discard(); setMode("marker"); }} style={{ flex: 1 }} />
        </View>
      )}
      {!lidar && <T small muted>この端末は奥行きセンサー（LiDAR）に対応していないため、校正マーカー方式で測ります。</T>}
      {msg ? <Level level="caution">{msg}</Level> : null}

      {!agreed ? (
        <Card>
          <T b>撮影の前に</T>
          <T small>・施設のルールと必要な同意を確認してください。</T>
          <T small>・顔・氏名・名札・リストバンド・書類が写らないようにしてください。</T>
          {mode === "lidar" ? <T small>・20〜50cm 程度の距離で、測る面に正対して撮影してください。</T> : <T small>・寸法が分かる基準マーカー（例：50mm四方）を測る部分と同じ面に置き、真上から撮影してください。</T>}
          <Btn kind="primary" title="確認した" onPress={async () => { if (mode === "marker" && !perm?.granted) { const r = await requestPerm(); if (!r.granted) { setMsg("カメラの許可がありません。"); return; } } setAgreed(true); }} />
          <Btn title="撮影せずに戻る" onPress={() => router.back()} />
        </Card>
      ) : !shot ? (
        <View style={{ gap: 10 }}>
          <View style={{ width: viewW, height: viewH, borderRadius: 12, overflow: "hidden", backgroundColor: C.surface }}>
            {mode === "lidar" && DepthCameraView
              ? <DepthCameraView ref={depthRef} style={{ flex: 1 }} onStatus={(e) => setDist(e.nativeEvent.distanceM)} />
              : <CameraView ref={cam} style={{ flex: 1 }} facing="back" />}
          </View>
          {mode === "lidar" && dist !== null && <T b style={{ color: dist >= 0.15 && dist <= 0.6 ? C.ink : C.danger }}>中央までの距離 {dist.toFixed(2)} m（20〜50cm が目安）</T>}
          <Btn kind="primary" title="撮影する" onPress={mode === "lidar" ? takeLidar : takeMarker} />
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {mode === "marker" && (
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <T small b>基準マーカーの一辺</T>
              {[25, 50, 100].map((v) => <Btn key={v} title={`${v}mm`} kind={mm === v ? "primary" : "default"} onPress={() => { setMm(v); setReviewed(false); }} />)}
            </View>
          )}
          <T b>{step}</T>
          <Pressable onPress={onTap} accessibilityLabel="タップして点を置く" style={{ width: viewW, height: viewH }}>
            <Image source={{ uri: shot.uri }} style={{ width: viewW, height: viewH, borderRadius: 12 }} contentFit="fill" accessibilityLabel="測定用の画像（保存されません）" />
            {marker.map((p, i) => dot(p, C.blue, "m" + i, String(i + 1)))}
            {outline.map((p, i) => dot(p, C.red, "o" + i))}
          </Pressable>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Btn title="一つ戻す" onPress={undo} />
            <Btn title="点をやり直す" onPress={() => { setMarker([]); setOutline([]); setReviewed(false); }} />
            <Btn title="撮り直す" kind="danger" onPress={discard} />
          </View>
          {outline.length >= 3 && (
            <Pressable onPress={() => setReviewed(!reviewed)} accessibilityRole="checkbox" accessibilityState={{ checked: reviewed }} style={{ flexDirection: "row", gap: 10, alignItems: "center", minHeight: 44 }}>
              <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: C.red, backgroundColor: reviewed ? C.red : C.white, alignItems: "center", justifyContent: "center" }}>{reviewed && <Text style={{ color: C.white, fontWeight: "900" }}>✓</Text>}</View>
              <T style={{ flex: 1 }}>{mode === "marker" ? "四隅と輪郭" : "輪郭"}が正しい位置にあることを目で確認した</T>
            </Pressable>
          )}
          {res && !res.ok && <Level level="caution">{res.failureReason}</Level>}
          {res?.ok && (
            <Card>
              <T small muted>推定・要確認（未検証の試作）{(res as { distanceM?: number }).distanceM ? `／距離 ${(res as { distanceM?: number }).distanceM} m` : ""}</T>
              <T>長径　<T b>{res.longAxisMm} mm</T></T>
              <T>直交する最大径　<T b>{res.perpendicularAxisMm} mm</T></T>
              <T>長径×直交最大径　<T b>{res.productCm2} cm²</T></T>
              <T>投影面積（輪郭）　<T b>{res.projectedAreaCm2} cm²</T></T>
              {res.warnings.map((w, i) => <Level key={i} level="caution">{w}</Level>)}
              <T small>DESIGN-R の大きさ（S）は「長径×それに直交する最大径」で評価します。</T>
            </Card>
          )}
        </View>
      )}
    </Screen>
  );
}
