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
