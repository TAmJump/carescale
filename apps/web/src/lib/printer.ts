// 印刷位置の補正など、端末ごとの印刷設定（医学内容には影響しない）。
import { useSyncExternalStore } from "react";

export interface PrinterSettings {
  type: "laser" | "inkjet";
  offsets: Record<string, { x: number; y: number }>; // 用紙IDごと（mm、0.1mm単位）
  checked: Record<string, string>; // 試し刷りで寸法を確認した用紙ID → 確認日
}
const KEY = "carescale.printer.v1";
const clamp = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-5, Math.min(5, Math.round(v * 10) / 10)) : 0);

function load(): PrinterSettings {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || "{}");
    const offsets: PrinterSettings["offsets"] = {};
    for (const [k, v] of Object.entries(r.offsets ?? {})) offsets[k] = { x: clamp((v as { x: number }).x), y: clamp((v as { y: number }).y) };
    return { type: r.type === "inkjet" ? "inkjet" : "laser", offsets, checked: typeof r.checked === "object" && r.checked ? r.checked : {} };
  } catch {
    return { type: "laser", offsets: {}, checked: {} };
  }
}
let state = load();
const subs = new Set<() => void>();
function save(n: PrinterSettings) {
  state = n;
  try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* noop */ }
  subs.forEach((f) => f());
}
export const usePrinter = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state);
export const printer = {
  setType: (type: PrinterSettings["type"]) => save({ ...state, type }),
  setOffset: (id: string, axis: "x" | "y", v: number) => {
    const cur = state.offsets[id] ?? { x: 0, y: 0 };
    save({ ...state, offsets: { ...state.offsets, [id]: { ...cur, [axis]: clamp(v) } } });
  },
  setChecked: (id: string, on: boolean) => {
    const c = { ...state.checked };
    if (on) c[id] = new Date().toISOString().slice(0, 10); else delete c[id];
    save({ ...state, checked: c });
  },
  reset: () => { try { localStorage.removeItem(KEY); } catch { /* noop */ } save({ type: "laser", offsets: {}, checked: {} }); },
};
