import { describe, it, expect } from "vitest";
import { createLLMProvider } from "../../src/llm/provider.js";

describe("createLLMProvider", () => {
  it("should create api provider for api config", () => {
    const provider = createLLMProvider({
      defaultProvider: "api",
      api: { provider: "claude", model: "claude-sonnet-4-5-20250514" },
      cli: { command: "claude" },
    });
    expect(provider.type).toBe("api");
  });

  it("should create cli provider for cli config", () => {
    const provider = createLLMProvider({
      defaultProvider: "cli",
      api: { provider: "claude", model: "claude-sonnet-4-5-20250514" },
      cli: { command: "claude" },
    });
    expect(provider.type).toBe("cli");
  });
});
