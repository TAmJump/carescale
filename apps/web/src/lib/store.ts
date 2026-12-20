// 端末に保存するのは「お気に入りのツールID・職種・言語・コンテンツ版」だけ。
// 写真・質問・スコア・選択内容・位置・患者情報は保存しない。
import { useSyncExternalStore } from "react";

export type RoleSetting = "" | "care" | "nurse" | "ems";
export interface Settings { favorites: string[]; role: RoleSetting; locale: "ja" }

const KEY = "carescale.settings.v1";
const ALLOWED_ROLES: RoleSetting[] = ["", "care", "nurse", "ems"];

function load(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    return {
      favorites: Array.isArray(raw.favorites) ? raw.favorites.filter((x: unknown) => typeof x === "string" && /^(T\d{3}|DEMO-\d{3})$/.test(x)) : [],
      role: ALLOWED_ROLES.includes(raw.role) ? raw.role : "",
      locale: "ja",
    };
  } catch {
    return { favorites: [], role: "", locale: "ja" };
  }
}

let state = load();
const subs = new Set<() => void>();
function save(next: Settings) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 保存できない環境でも動作は継続 */ }
  subs.forEach((f) => f());
}

export function useSettings(): Settings {
  return useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state);
}
export const settings = {
  setRole: (role: RoleSetting) => save({ ...state, role }),
  toggleFavorite: (id: string) =>
    save({ ...state, favorites: state.favorites.includes(id) ? state.favorites.filter((x) => x !== id) : [...state.favorites, id] }),
  moveFavorite: (id: string, dir: -1 | 1) => {
    const f = [...state.favorites]; const i = f.indexOf(id); const j = i + dir;
    if (i < 0 || j < 0 || j >= f.length) return;
    [f[i], f[j]] = [f[j], f[i]]; save({ ...state, favorites: f });
  },
  reset: () => { try { localStorage.removeItem(KEY); } catch { /* noop */ } save({ favorites: [], role: "", locale: "ja" }); },
};
