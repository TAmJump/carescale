import { useSyncExternalStore } from "react";

// 対象選択（v4.0）：メモリのみ。localStorage・URL・履歴に入れない。再読み込み・リセットで消える。
export type AgeGroup = "0-5" | "6-12" | "13-19" | "20-39" | "40-64" | "65+";
export interface Target {
  ageYears: number | null;   // 個別年齢（0〜100）。100歳超は 101
  ageUnknown: boolean;
  sex: "female" | "male" | "unspecified";
  build: "slender" | "average" | "larger" | "unspecified";
  skin: "1" | "2" | "3" | "4" | "unspecified";
}
const EMPTY: Target = { ageYears: null, ageUnknown: false, sex: "unspecified", build: "unspecified", skin: "unspecified" };
let state: Target = EMPTY;
const subs = new Set<() => void>();
export const target = {
  get: () => state,
  set: (p: Partial<Target>) => { state = { ...state, ...p }; subs.forEach((f) => f()); },
  reset: () => { state = EMPTY; subs.forEach((f) => f()); },
};
export function useTarget(): Target {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
}
export const AGE_GROUPS: { id: AgeGroup; label: string; min: number; max: number; rep: number; picto: string }[] = [
  { id: "0-5", label: "0〜5歳", min: 0, max: 5, rep: 3, picto: "infant" },
  { id: "6-12", label: "6〜12歳", min: 6, max: 12, rep: 9, picto: "child" },
  { id: "13-19", label: "13〜19歳", min: 13, max: 19, rep: 16, picto: "teen" },
  { id: "20-39", label: "20〜39歳", min: 20, max: 39, rep: 30, picto: "young_adult" },
  { id: "40-64", label: "40〜64歳", min: 40, max: 64, rep: 52, picto: "middle_age" },
  { id: "65+", label: "65歳以上", min: 65, max: 200, rep: 75, picto: "senior" },
];
export function ageGroupOf(age: number | null): AgeGroup | null {
  if (age === null) return null;
  return AGE_GROUPS.find((g) => age >= g.min && age <= g.max)?.id ?? null;
}
export function isActive(t: Target) {
  return t.ageYears !== null || t.ageUnknown || t.sex !== "unspecified" || t.build !== "unspecified" || t.skin !== "unspecified";
}
