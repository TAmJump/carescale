import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { Tool } from "../packages/schema/src/index.ts";
import { evaluate, runTestCases, searchTools, normalize, UNKNOWN, NA } from "../packages/core/src/index.ts";

const dir = (d: string) => fs.readdirSync(d).map((f) => Tool.parse(JSON.parse(fs.readFileSync(path.join(d, f), "utf8"))));
const demo = dir("tests/fixtures-demo");
const drafts = dir("content/tools");

describe("content", () => {
  it("100 tools parse, are review (not published) and rights are pending", () => {
    expect(drafts).toHaveLength(100);
    for (const t of drafts) { expect(t.status).toBe("review"); expect(t.rights.status).toBe("pending"); expect(t.clinicalReview.status).toBe("pending"); }
  });
  it("all 100 golden cases pass", () => {
    for (const t of drafts) expect(runTestCases(t)).toEqual([]);
  });
  it("demo golden cases all pass", () => {
    for (const t of demo) expect(runTestCases(t)).toEqual([]);
  });
});

describe("engine", () => {
  const t = demo.find((x) => x.id === "DEMO-001")!;
  it("no result until required fields are filled", () => {
    expect(evaluate(t, {}).status).toBe("incomplete");
    expect(evaluate(t, { a: "a1", b: "b1" }).score).toBeUndefined();
  });
  it("unknown / NA are not converted to 0", () => {
    const r = evaluate(t, { a: "a2", b: UNKNOWN, c: "c0" });
    expect(r.status).toBe("not_assessable");
    expect(r.score).toBeUndefined();
    expect(evaluate(t, { a: "a2", b: "b0", c: NA }).score).toBeUndefined();
  });
  it("NA rejected where not allowed", () => {
    expect(evaluate(t, { a: NA, b: "b0", c: "c0" }).status).toBe("invalid");
  });
  it("band boundaries", () => {
    expect(evaluate(t, { a: "a1", b: "b0", c: "c0" }).label).toBe("区分Ⅰ（架空）");
    expect(evaluate(t, { a: "a1", b: "b1", c: "c0" }).label).toBe("区分Ⅱ（架空）");
    expect(evaluate(t, { a: "a1", b: "b3", c: "c0" }).label).toBe("区分Ⅱ（架空）"); // 4点
    expect(evaluate(t, { a: "a2", b: "b3", c: "c0" }).label).toBe("区分Ⅲ（架空）");
  });
  it("calc: range check and divide-by-zero guard", () => {
    const c = demo.find((x) => x.id === "DEMO-004")!;
    expect(evaluate(c, { vol: 500, dpm: 60, min: 60 }).value).toBe(500);
    expect(evaluate(c, { vol: 500, dpm: 20, min: 0 }).status).toBe("invalid");
    expect(evaluate(c, { vol: 9999, dpm: 20, min: 60 }).status).toBe("invalid");
    expect(evaluate(c, { vol: 500, dpm: 33, min: 60 }).status).toBe("invalid");
  });
});

describe("search", () => {
  it("normalizes kana / width / case", () => {
    expect(normalize("ＤＥＳＩＧＮ－Ｒ")).toBe("designr");
    expect(normalize("ジョクソウ")).toBe("じょくそう");
  });
  it("finds by alias in hiragana, katakana and kanji", () => {
    for (const q of ["褥瘡", "じょくそう", "ジョクソウ", "べん", "てきか"]) expect(searchTools(demo, q).length).toBeGreaterThan(0);
    expect(searchTools(demo, "存在しない語")).toHaveLength(0);
  });
  it("role filter", () => {
    expect(searchTools(demo, "", { role: "ems" }).every((t) => t.roles.includes("ems"))).toBe(true);
  });
});

import { homography, applyH, measureWound } from "../packages/core/src/index";
describe("v4.0 camera measurement", () => {
  const marker = [{ x: 100, y: 100 }, { x: 300, y: 100 }, { x: 300, y: 300 }, { x: 100, y: 300 }]; // 200px = 50mm
  it("homography maps the marker corners", () => {
    const H = homography(marker, [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }, { x: 0, y: 50 }])!;
    const p = applyH(H, { x: 200, y: 200 });
    expect(p.x).toBeCloseTo(25); expect(p.y).toBeCloseTo(25);
  });
  it("measures a rectangle: long axis, perpendicular, product and area", () => {
    // 40mm x 20mm の長方形（160px x 80px）
    const outline = [{ x: 400, y: 400 }, { x: 560, y: 400 }, { x: 560, y: 480 }, { x: 400, y: 480 }];
    const r = measureWound({ markerPx: marker, markerMm: { w: 50, h: 50 }, outlinePx: outline, boundaryReviewed: true });
    expect(r.ok).toBe(true);
    expect(r.longAxisMm).toBeCloseTo(Math.hypot(40, 20), 0);
    expect(r.projectedAreaCm2).toBeCloseTo(8, 1);
  });
  it("perspective-skewed marker still recovers true size", () => {
    const sk = [{ x: 120, y: 100 }, { x: 280, y: 100 }, { x: 320, y: 300 }, { x: 80, y: 300 }];
    const H = homography([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }, { x: 0, y: 50 }], sk)!; // 平面→画像
    const sq = [{ x: 10, y: 10 }, { x: 40, y: 10 }, { x: 40, y: 40 }, { x: 10, y: 40 }].map((p) => applyH(H, p));
    const r = measureWound({ markerPx: sk, markerMm: { w: 50, h: 50 }, outlinePx: sq, boundaryReviewed: true });
    expect(r.ok).toBe(true);
    expect(r.projectedAreaCm2).toBeCloseTo(9, 1);
    expect(r.perpendicularAxisMm).toBeGreaterThan(29);
  });
  it("refuses without review, with too small or reversed marker", () => {
    const outline = [{ x: 400, y: 400 }, { x: 560, y: 400 }, { x: 560, y: 480 }];
    expect(measureWound({ markerPx: marker, markerMm: { w: 50, h: 50 }, outlinePx: outline, boundaryReviewed: false }).ok).toBe(false);
    expect(measureWound({ markerPx: marker.map((p) => ({ x: p.x / 10, y: p.y / 10 })), markerMm: { w: 50, h: 50 }, outlinePx: outline, boundaryReviewed: true }).ok).toBe(false);
    expect(measureWound({ markerPx: [marker[0], marker[2], marker[1], marker[3]], markerMm: { w: 50, h: 50 }, outlinePx: outline, boundaryReviewed: true }).ok).toBe(false);
  });
});
