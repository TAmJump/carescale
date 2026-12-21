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
    expect(m.tools.every((t: { status: string }) => t.status === "demo")).toBe(true);
  });
  it("a published tool that fails its golden case breaks the build", () => {
    const f = "content/tools/T999_tmp.json";
    const t = JSON.parse(fs.readFileSync("content/demo/DEMO-001.json", "utf8"));
    Object.assign(t, { id: "T999", status: "published", rights: { status: "approved", approvalId: "X", display: "approved", print: "pending", pdfDistribution: "pending" }, clinicalReview: { status: "approved", reviewedAt: "2026-12-21", reviewerId: "R" } });
    t.testCases[0].expect.score = 99;
    fs.writeFileSync(f, JSON.stringify(t));
    try { expect(() => run("production")).toThrow(); } finally { fs.unlinkSync(f); run("demo"); }
  });
});

import { Tool, canDisplay, canPrint, canPdf } from "../packages/schema/src/index.ts";
describe("v1.1 display / print gates", () => {
  const base = JSON.parse(fs.readFileSync("content/demo/DEMO-001.json", "utf8"));
  const pub = (over: object) => Tool.parse({ ...base, id: "T998", status: "published", clinicalReview: { status: "approved", reviewedAt: "x", reviewerId: "r" }, ...over });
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
