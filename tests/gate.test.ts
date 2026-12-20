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
    Object.assign(t, { id: "T999", status: "published", rights: { status: "approved", approvalId: "X" }, clinicalReview: { status: "approved", reviewedAt: "2026-12-21", reviewerId: "R" } });
    t.testCases[0].expect.score = 99;
    fs.writeFileSync(f, JSON.stringify(t));
    try { expect(() => run("production")).toThrow(); } finally { fs.unlinkSync(f); run("demo"); }
  });
});
