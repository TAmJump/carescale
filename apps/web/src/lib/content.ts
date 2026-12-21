import { useEffect, useState } from "react";
import { Manifest, type Tool } from "@carescale/schema";

export interface ContentState {
  status: "loading" | "ready" | "error";
  manifest?: Manifest;
  expired: boolean;
  error?: string;
}

let cache: ContentState = { status: "loading", expired: false };
const subs = new Set<(s: ContentState) => void>();
let started = false;

async function fetchManifest() {
  try {
    const res = await fetch("/content/manifest.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(String(res.status));
    const m = Manifest.parse(await res.json());
    // 公開マニフェストに draft が混ざっていたら表示しない（二重の安全策）
    m.tools = m.tools.filter((t) => t.status === "published" || (m.mode === "demo" && (t.status === "demo" || t.status === "review")));
    cache = { status: "ready", manifest: m, expired: new Date(m.expiresAt).getTime() < Date.now() };
  } catch (e) {
    cache = { status: "error", expired: false, error: "コンテンツを読み込めませんでした。通信状態を確認してください。" };
  }
  subs.forEach((f) => f(cache));
}

export function reloadContent() { cache = { status: "loading", expired: false }; subs.forEach((f) => f(cache)); return fetchManifest(); }

export function useContent(): ContentState {
  const [s, set] = useState(cache);
  useEffect(() => {
    subs.add(set);
    if (!started) { started = true; fetchManifest(); }
    return () => { subs.delete(set); };
  }, []);
  return s;
}

export function useTool(id: string | undefined): { tool?: Tool; state: ContentState } {
  const state = useContent();
  return { tool: state.manifest?.tools.find((t) => t.id === id), state };
}

export function useOnline(): boolean {
  const [on, set] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  useEffect(() => {
    const a = () => set(true), b = () => set(false);
    window.addEventListener("online", a); window.addEventListener("offline", b);
    return () => { window.removeEventListener("online", a); window.removeEventListener("offline", b); };
  }, []);
  return on;
}
