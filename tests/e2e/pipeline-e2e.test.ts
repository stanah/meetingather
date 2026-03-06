import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { updateDocsStep } from "../../src/steps/update-docs.js";
import { renderStep } from "../../src/steps/render.js";
import { defaultConfig } from "../../src/config.js";

const OUTPUT_DIR = "/tmp/mg-e2e";

describe("pipeline e2e: update-docs → render", () => {
  const config = defaultConfig();
  const context = {
    config,
    outputDir: OUTPUT_DIR,
    meetingId: "e2e-test",
  };

  it("should run update-docs and produce knowledge json", async () => {
    const summaryPath = `${OUTPUT_DIR}/meetings/e2e-test/summary.json`;
    expect(existsSync(summaryPath)).toBe(true);

    const knowledgePath = await updateDocsStep.execute(summaryPath, context);
    expect(existsSync(knowledgePath)).toBe(true);

    const knowledge = JSON.parse(readFileSync(knowledgePath, "utf-8"));
    expect(knowledge.entries.length).toBeGreaterThan(0);
    expect(knowledge.entries.some((e: any) => e.category === "decision")).toBe(true);
    expect(knowledge.entries.some((e: any) => e.category === "action_item")).toBe(true);
  });

  it("should run render and produce markdown", async () => {
    const knowledgePath = `${OUTPUT_DIR}/knowledge/general.json`;
    const rendered = await renderStep.execute(knowledgePath, context);
    expect(existsSync(rendered)).toBe(true);

    const md = readFileSync(rendered, "utf-8");
    expect(md).toContain("# e2e-test");
    expect(md).toContain("週次定例会議");
    expect(md).toContain("リリース日を3月10日に決定");
    expect(md).toContain("タスクB");
  });
});
