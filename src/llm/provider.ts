import type { Config } from "../config.js";

export interface LLMProvider {
  type: "api" | "cli";
  generate(prompt: string, options?: { jsonMode?: boolean }): Promise<string>;
}

export function createLLMProvider(llmConfig: Config["llm"]): LLMProvider {
  if (llmConfig.defaultProvider === "cli") {
    return createCLIProvider(llmConfig.cli);
  }
  return createAPIProvider(llmConfig.api);
}

function createAPIProvider(config: Config["llm"]["api"]): LLMProvider {
  return {
    type: "api",
    async generate(prompt: string, _options?: { jsonMode?: boolean }): Promise<string> {
      if (config.provider === "openai") {
        const { generateWithAPI } = await import("./api/openai.js");
        return generateWithAPI(prompt, config.model);
      }
      const { generateWithAPI } = await import("./api/claude.js");
      return generateWithAPI(prompt, config.model);
    },
  };
}

function createCLIProvider(config: Config["llm"]["cli"]): LLMProvider {
  return {
    type: "cli",
    async generate(prompt: string, _options?: { jsonMode?: boolean }): Promise<string> {
      if (config.command === "kiro-cli") {
        const { generateWithCLI } = await import("./cli/kiro.js");
        return generateWithCLI(prompt);
      }
      const { generateWithCLI } = await import("./cli/claude-code.js");
      return generateWithCLI(prompt);
    },
  };
}
