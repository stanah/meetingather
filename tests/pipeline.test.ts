import { describe, it, expect } from "vitest";
import { Pipeline, type Step, type PipelineContext } from "../src/pipeline.js";

const makeStep = (
  name: string,
  fn: (input: any) => any
): Step<any, any> => ({
  name,
  execute: async (input: any, _ctx: PipelineContext) => fn(input),
});

describe("Pipeline", () => {
  it("should execute all steps in order", async () => {
    const pipeline = new Pipeline([
      makeStep("double", (n: number) => n * 2),
      makeStep("addOne", (n: number) => n + 1),
    ]);

    const result = await pipeline.run(5, {
      config: {} as any,
      outputDir: "/tmp/test",
      meetingId: "test",
    });
    expect(result).toBe(11);
  });

  it("should start from a specific step", async () => {
    const log: string[] = [];
    const pipeline = new Pipeline([
      makeStep("a", () => { log.push("a"); return 1; }),
      makeStep("b", () => { log.push("b"); return 2; }),
      makeStep("c", () => { log.push("c"); return 3; }),
    ]);

    await pipeline.run(0, {
      config: {} as any,
      outputDir: "/tmp/test",
      meetingId: "test",
      fromStep: "b",
    });
    expect(log).toEqual(["b", "c"]);
  });

  it("should throw if fromStep does not exist", async () => {
    const pipeline = new Pipeline([makeStep("a", (n: number) => n)]);

    await expect(
      pipeline.run(0, {
        config: {} as any,
        outputDir: "/tmp/test",
        meetingId: "test",
        fromStep: "nonexistent",
      })
    ).rejects.toThrow("Step not found: nonexistent");
  });

  it("should return step names", () => {
    const pipeline = new Pipeline([
      makeStep("a", () => 1),
      makeStep("b", () => 2),
    ]);
    expect(pipeline.getStepNames()).toEqual(["a", "b"]);
  });
});
