import { Platform } from "react-native";
import { requireNativeView, requireOptionalNativeModule } from "expo";
import type { ComponentType, Ref } from "react";
import type { ViewProps } from "react-native";

// 奥行きセンサー（LiDAR / ARKit sceneDepth）。iOS の LiDAR 搭載端末のみ。それ以外は null を返し、校正マーカー方式を使う。
export interface DepthCapture {
  image: string; displayRotation: 0 | 90;
  imageWidth: number; imageHeight: number;
  depth: string; depthWidth: number; depthHeight: number; confidence?: string | null;
  fx: number; fy: number; cx: number; cy: number;
}
export interface DepthViewHandle { capture(): Promise<DepthCapture>; stop(): Promise<void> }
type Props = ViewProps & { ref?: Ref<DepthViewHandle>; onStatus?: (e: { nativeEvent: { distanceM: number } }) => void };

const mod = Platform.OS === "ios" ? requireOptionalNativeModule<{ isSupported(): boolean }>("SyDepth") : null;
export const depthSupported = (): boolean => { try { return !!mod?.isSupported(); } catch { return false; } };
export const DepthCameraView: ComponentType<Props> | null = mod ? requireNativeView<Props>("SyDepth") : null;

/** base64 → Float32Array / Uint8Array（リトルエンディアン） */
export function decodeBase64(b64: string): Uint8Array {
  const bin = globalThis.atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
