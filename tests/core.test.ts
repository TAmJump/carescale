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
    expect(drafts.length).toBeGreaterThanOrEqual(100);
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

import { measureWithDepth, regionGrow, quadFromMask, outlineFromMask, type DepthFrame } from "../packages/core/src/index";
describe("v4.0 depth measurement (LiDAR)", () => {
  // 0.3m 先の、カメラに正対した平面。fx=fy=1400, 画像 1920x1440, 深度 256x192
  const mk = (tiltZ = (_x: number) => 0.3): DepthFrame => {
    const depthW = 256, depthH = 192, depth = new Float32Array(depthW * depthH), confidence = new Uint8Array(depthW * depthH).fill(2);
    for (let y = 0; y < depthH; y++) for (let x = 0; x < depthW; x++) depth[y * depthW + x] = tiltZ(x);
    return { imageW: 1920, imageH: 1440, depthW, depthH, depth, confidence, fx: 1400, fy: 1400, cx: 960, cy: 720 };
  };
  const toPx = (Xmm: number, Ymm: number, z = 0.3) => ({ x: 960 + (Xmm / 1000) * 1400 / z, y: 720 + (Ymm / 1000) * 1400 / z });
  it("measures a 40x20mm rectangle on a frontal plane", () => {
    const sensorPts = [toPx(-20, -10), toPx(20, -10), toPx(20, 10), toPx(-20, 10)];
    const r = measureWithDepth({ frame: mk(), outlinePx: sensorPts, displayRotation: 0, boundaryReviewed: true });
    expect(r.ok).toBe(true);
    expect(r.projectedAreaCm2).toBeCloseTo(8, 1);
    expect(r.longAxisMm).toBeCloseTo(Math.hypot(40, 20), 0);
    expect(r.distanceM).toBeCloseTo(0.3, 2);
  });
  it("maps portrait display coordinates (rotated 90°) back to the sensor", () => {
    const s = [toPx(-20, -10), toPx(20, -10), toPx(20, 10), toPx(-20, 10)];
    const disp = s.map((p) => ({ x: 1440 - 1 - p.y, y: p.x })); // センサー→時計回り90°
    const r = measureWithDepth({ frame: mk(), outlinePx: disp, displayRotation: 90, boundaryReviewed: true });
    expect(r.ok).toBe(true);
    expect(r.projectedAreaCm2).toBeCloseTo(8, 1);
  });
  it("refuses when too far, unreviewed, or low confidence", () => {
    const pts = [toPx(-20, -10, 1.5), toPx(20, -10, 1.5), toPx(0, 10, 1.5)];
    expect(measureWithDepth({ frame: mk(() => 1.5), outlinePx: pts, displayRotation: 0, boundaryReviewed: true }).ok).toBe(false);
    const p2 = [toPx(-20, -10), toPx(20, -10), toPx(0, 10)];
    expect(measureWithDepth({ frame: mk(), outlinePx: p2, displayRotation: 0, boundaryReviewed: false }).ok).toBe(false);
    const f = mk(); f.confidence!.fill(0);
    expect(measureWithDepth({ frame: f, outlinePx: p2, displayRotation: 0, boundaryReviewed: true }).ok).toBe(false);
  });
});
describe("v4.0 auto suggestion", () => {
  const w = 200, h = 150;
  const img = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(230) };
  for (let y = 20; y < 70; y++) for (let x = 20; x < 70; x++) { const k = (y * w + x) * 4; img.data[k] = 20; img.data[k + 1] = 20; img.data[k + 2] = 20; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x - 140) ** 2 / 900 + (y - 100) ** 2 / 400 <= 1) { const k = (y * w + x) * 4; img.data[k] = 190; img.data[k + 1] = 60; img.data[k + 2] = 70; }
  it("finds the marker corners", () => {
    const m = regionGrow(img, { x: 45, y: 45 })!;
    const q = quadFromMask(m, w, h)!;
    expect(q[0].x).toBeCloseTo(20, -1); expect(q[0].y).toBeCloseTo(20, -1);
    expect(q[2].x).toBeCloseTo(69, -1); expect(q[2].y).toBeCloseTo(69, -1);
  });
  it("suggests an outline around the wound region", () => {
    const m = regionGrow(img, { x: 140, y: 100 })!;
    const o = outlineFromMask(m, w, h, 24)!;
    expect(o.length).toBe(24);
    expect(Math.max(...o.map((p) => p.x)) - Math.min(...o.map((p) => p.x))).toBeGreaterThan(55);
  });
});

describe("BMI extras", () => {
  it("adds standard weight and normal range for the entered height", async () => {
    const fs = await import("node:fs");
    const t = (await import("../packages/schema/src/index")).Tool.parse(JSON.parse(fs.readFileSync("content/tools/T079.json", "utf8")));
    const { evaluate } = await import("../packages/core/src/index");
    const r = evaluate(t, { wt: 72, ht: 175 });
    expect(r.value).toBe(23.5);
    expect(r.extras?.[0].value).toBe("67.4 kg");
    expect(r.extras?.[1].value).toBe("56.7〜76.6 kg 未満");
  });
});
