import { describe, it, expect } from "vitest";
import { ConfigSchema, defaultConfig } from "../src/config.js";

describe("ConfigSchema", () => {
  it("should validate a full config", () => {
    const result = ConfigSchema.safeParse({
      llm: {
        defaultProvider: "api",
        api: { provider: "claude", model: "claude-sonnet-4-5-20250514" },
        cli: { command: "claude" },
      },
      transcriber: {
        engine: "whisperx",
        whisperx: { language: "ja", model: "large-v3", device: "cpu" },
        moonshine: { language: "ja", model: "moonshine-tiny-ja" },
      },
      output: { dir: "./output", template: "./templates/default.md.hbs" },
      knowledge: {
        mappings: [{ match: "*", target: "knowledge/general.json" }],
      },
    });
    expect(result.success).toBe(true);
  });

  it("should provide defaults for optional fields", () => {
    const config = defaultConfig();
    expect(config.llm.defaultProvider).toBe("api");
    expect(config.transcriber.engine).toBe("whisperx");
    expect(config.transcriber.whisperx.language).toBe("ja");
    expect(config.output.dir).toBe("./output");
  });

  it("should validate partial config with defaults", () => {
    const result = ConfigSchema.safeParse({
      llm: { defaultProvider: "cli" },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.llm.defaultProvider).toBe("cli");
      expect(result.data.transcriber.engine).toBe("whisperx");
    }
  });
});

describe("transcriber config", () => {
  it("should default to whisperx engine", () => {
    const config = defaultConfig();
    expect(config.transcriber.engine).toBe("whisperx");
  });

  it("should accept moonshine engine", () => {
    const config = ConfigSchema.parse({
      transcriber: { engine: "moonshine", moonshine: { language: "ja", model: "moonshine-tiny-ja" } },
    });
    expect(config.transcriber.engine).toBe("moonshine");
    expect(config.transcriber.moonshine.language).toBe("ja");
  });

  it("should preserve whisperx defaults in transcriber", () => {
    const config = defaultConfig();
    expect(config.transcriber.whisperx.language).toBe("ja");
    expect(config.transcriber.whisperx.model).toBe("large-v3");
    expect(config.transcriber.whisperx.device).toBe("cpu");
  });

  it("should provide moonshine defaults", () => {
    const config = defaultConfig();
    expect(config.transcriber.moonshine.language).toBe("ja");
    expect(config.transcriber.moonshine.model).toBe("moonshine-tiny-ja");
  });
});
