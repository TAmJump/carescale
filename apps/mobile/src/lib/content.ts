// 同梱のマニフェストで即時起動し、通信できればWeb版と同じ公開マニフェストに更新する（メモリ上のみ）。
import { useEffect, useState } from "react";
import Constants from "expo-constants";
import { Manifest } from "@carescale/schema";
import bundled from "../content/manifest.json";

export interface ContentState { manifest: Manifest; expired: boolean; source: "bundled" | "remote" }

const parse = (raw: unknown): Manifest => {
  const m = Manifest.parse(raw);
  m.tools = m.tools.filter((t) => t.status === "published" || (m.mode === "demo" && (t.status === "demo" || t.status === "review")));
  return m;
};
let state: ContentState = (() => { const m = parse(bundled); return { manifest: m, expired: new Date(m.expiresAt).getTime() < Date.now(), source: "bundled" }; })();
const subs = new Set<(s: ContentState) => void>();
let started = false;

export async function refreshContent(): Promise<"updated" | "same" | "failed"> {
  const url = (Constants.expoConfig?.extra as { contentUrl?: string } | undefined)?.contentUrl;
  if (!url) return "failed";
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(url, { signal: ctl.signal, headers: { "Cache-Control": "no-cache" } });
    clearTimeout(t);
    if (!res.ok) return "failed";
    const m = parse(await res.json());
    // 同梱版がデモの場合、本番マニフェストで上書きしない（その逆も同じ）
    if (m.mode !== state.manifest.mode) return "same";
    if (m.hash === state.manifest.hash) return "same";
    state = { manifest: m, expired: new Date(m.expiresAt).getTime() < Date.now(), source: "remote" };
    subs.forEach((f) => f(state));
    return "updated";
  } catch {
    return "failed";
  }
}

export function useContent(): ContentState {
  const [s, set] = useState(state);
  useEffect(() => {
    subs.add(set);
    if (!started) { started = true; refreshContent(); }
    return () => { subs.delete(set); };
  }, []);
  return s;
}
export function useTool(id?: string) {
  const s = useContent();
  return { tool: s.manifest.tools.find((t) => t.id === id), state: s };
}
