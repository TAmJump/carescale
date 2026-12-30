import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const run = (mode: string) => execFileSync("node", ["--experimental-strip-types", "--no-warnings", "scripts/build-content.ts"], { env: { ...process.env, CONTENT_MODE: mode }, encoding: "utf8" });
const manifest = () => JSON.parse(fs.readFileSync("apps/web/public/content/manifest.json", "utf8"));

describe("release gate", () => {
  it("production publishes no draft or demo tools", () => {
    run("production");
    expect(manifest().tools).toHaveLength(0);
    run("demo");
    const m = manifest();
    expect(m.tools.every((t: { status: string }) => t.status === "review")).toBe(true);
    expect(m.tools.length).toBeGreaterThanOrEqual(100);
  });
  it("a published tool that fails its golden case breaks the build", () => {
    const f = "content/tools/T999_tmp.json";
    const t = JSON.parse(fs.readFileSync("tests/fixtures-demo/DEMO-001.json", "utf8"));
    Object.assign(t, { id: "T999", status: "published", sourceVerified: true, regulatoryReview: { status: "completed" }, rights: { status: "approved", approvalId: "X", display: "approved", print: "pending", pdfDistribution: "pending" }, clinicalReview: { status: "approved", reviewedAt: "2026-12-21", reviewerId: "R" } });
    t.testCases[0].expect.score = 99;
    t.assets = []; delete t.quickView;
    fs.writeFileSync(f, JSON.stringify(t));
    try { expect(() => run("production")).toThrow(); } finally { fs.unlinkSync(f); run("demo"); }
  });
});

import { Tool, canDisplay, canPrint, canPdf } from "../packages/schema/src/index.ts";
describe("v1.1 display / print gates", () => {
  const base = JSON.parse(fs.readFileSync("tests/fixtures-demo/DEMO-001.json", "utf8"));
  const pub = (over: object) => Tool.parse({ ...base, id: "T998", status: "published", sourceVerified: true, regulatoryReview: { status: "completed" }, clinicalReview: { status: "approved", reviewedAt: "x", reviewerId: "r" }, ...over });
  it("display needs rights.display", () => {
    expect(canDisplay(pub({ rights: { status: "approved", approvalId: "A", display: "pending" } }))).toBe(false);
    expect(canDisplay(pub({ rights: { status: "approved", approvalId: "A", display: "approved" } }))).toBe(true);
  });
  it("print and PDF need their own rights", () => {
    const pc = { ...base.printCard, printRightsApproved: true, redistributionApproved: false };
    const t = pub({ rights: { status: "approved", approvalId: "A", display: "approved", print: "approved", pdfDistribution: "pending" }, printCard: pc });
    expect(canPrint(t)).toBe(true);
    expect(canPdf(t)).toBe(false);
  });
  it("version mismatch blocks display", () => {
    const t = pub({ standardEdition: "2020", rights: { status: "approved", approvalId: "A", display: "approved" }, quickView: { ...base.quickView, reviewedVersion: "2013" } });
    expect(canDisplay(t)).toBe(false);
  });
});

import { PaperModel, paperPrintable } from "../packages/schema/src/index.ts";
describe("v1.2 paper master", () => {
  const papers = PaperModel.array().parse(JSON.parse(fs.readFileSync("content/papers/papers.json", "utf8")));
  it("uncut layouts fit A4 as specified", () => {
    for (const p of papers.filter((x) => x.cutType === "uncut")) {
      const right = 210 - (p.marginLeftMm! + p.pitchXMm! + p.cardWidthMm);
      const bottom = 297 - (p.marginTopMm! + 3 * p.pitchYMm! + p.cardHeightMm);
      expect(Math.abs(right - p.marginLeftMm!)).toBeLessThan(0.01); // 左右対称
      expect(Math.abs(bottom - p.marginTopMm!)).toBeLessThan(0.01); // 上下対称
    }
  });
  it("precut without verified layout cannot print", () => {
    for (const p of papers.filter((x) => x.cutType === "precut")) expect(paperPrintable(p, true).ok).toBe(false);
  });
  it("uncut needs a device test print first", () => {
    const p = papers.find((x) => x.id === "folex-clp-20a4-91")!;
    expect(paperPrintable(p, false).ok).toBe(false);
    expect(paperPrintable(p, true).ok).toBe(true);
  });
});

describe("ledger release flag", () => {
  const base = JSON.parse(fs.readFileSync("tests/fixtures-demo/DEMO-001.json", "utf8"));
  const mk = (o: object) => Tool.parse({ ...base, id: "T997", status: "published", clinicalReview: { status: "approved", reviewedAt: "x", reviewerId: "r" }, rights: { status: "approved", approvalId: "A", display: "approved" }, sourceVerified: true, regulatoryReview: { status: "completed" }, ...o });
  it("needs source verification and regulatory review", () => {
    expect(canDisplay(mk({}))).toBe(true);
    expect(canDisplay(mk({ sourceVerified: false }))).toBe(false);
    expect(canDisplay(mk({ regulatoryReview: { status: "pending" } }))).toBe(false);
  });
});
