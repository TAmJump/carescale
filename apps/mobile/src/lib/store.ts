// 端末に保存するのは「お気に入りのツールID・職種」だけ。写真・入力・結果は保存しない。
import { useSyncExternalStore } from "react";
import { File, Paths } from "expo-file-system";

export type RoleSetting = "" | "care" | "nurse" | "ems";
export interface Settings { favorites: string[]; role: RoleSetting }
const ROLES: RoleSetting[] = ["", "care", "nurse", "ems"];
const file = () => new File(Paths.document, "carescale-settings.json");

function load(): Settings {
  try {
    const f = file();
    if (!f.exists) return { favorites: [], role: "" };
    const raw = JSON.parse(f.textSync());
    return {
      favorites: Array.isArray(raw.favorites) ? raw.favorites.filter((x: unknown) => typeof x === "string" && /^(T\d{3}|DEMO-\d{3})$/.test(x as string)) : [],
      role: ROLES.includes(raw.role) ? raw.role : "",
    };
  } catch {
    return { favorites: [], role: "" };
  }
}

let state: Settings = load();
const subs = new Set<() => void>();
function save(next: Settings) {
  state = next;
  try { const f = file(); if (!f.exists) f.create(); f.writeSync(JSON.stringify(state)); } catch { /* 保存できなくても動作は継続 */ }
  subs.forEach((s) => s());
}
export function useSettings(): Settings {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state);
}
export const settings = {
  setRole: (role: RoleSetting) => save({ ...state, role }),
  toggleFavorite: (id: string) => save({ ...state, favorites: state.favorites.includes(id) ? state.favorites.filter((x) => x !== id) : [...state.favorites, id] }),
  moveFavorite: (id: string, dir: -1 | 1) => {
    const f = [...state.favorites]; const i = f.indexOf(id); const j = i + dir;
    if (i < 0 || j < 0 || j >= f.length) return; [f[i], f[j]] = [f[j], f[i]]; save({ ...state, favorites: f });
  },
  reset: () => { try { const f = file(); if (f.exists) f.delete(); } catch { /* noop */ } save({ favorites: [], role: "" }); },
};
