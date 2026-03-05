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
      whisperx: { language: "ja", model: "large-v3", device: "cpu" },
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
    expect(config.whisperx.language).toBe("ja");
    expect(config.output.dir).toBe("./output");
  });

  it("should validate partial config with defaults", () => {
    const result = ConfigSchema.safeParse({
      llm: { defaultProvider: "cli" },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.llm.defaultProvider).toBe("cli");
      expect(result.data.whisperx.language).toBe("ja");
    }
  });
});
