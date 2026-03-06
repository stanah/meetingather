import { z } from "zod";
import { cosmiconfig } from "cosmiconfig";

const LLMApiSchema = z.object({
  provider: z.enum(["claude", "openai"]).default("claude"),
  model: z.string().default("claude-sonnet-4-5-20250514"),
});

const LLMCliSchema = z.object({
  command: z.enum(["claude", "kiro-cli"]).default("claude"),
});

const LLMSchema = z.object({
  defaultProvider: z.enum(["api", "cli"]).default("api"),
  api: LLMApiSchema.default(() => LLMApiSchema.parse({})),
  cli: LLMCliSchema.default(() => LLMCliSchema.parse({})),
});

const WhisperXSchema = z.object({
  language: z.string().default("ja"),
  model: z.string().default("large-v3"),
  device: z.string().default("cpu"),
});

const MoonshineSchema = z.object({
  language: z.string().default("ja"),
  model: z.string().default("moonshine-tiny-ja"),
});

const TranscriberSchema = z.object({
  engine: z.enum(["whisperx", "moonshine"]).default("whisperx"),
  whisperx: WhisperXSchema.default(() => WhisperXSchema.parse({})),
  moonshine: MoonshineSchema.default(() => MoonshineSchema.parse({})),
});

const OutputSchema = z.object({
  dir: z.string().default("./output"),
  template: z.string().default("./templates/default.md.hbs"),
});

const KnowledgeMappingSchema = z.object({
  match: z.string(),
  target: z.string(),
});

const KnowledgeSchema = z.object({
  mappings: z.array(KnowledgeMappingSchema).default([{ match: "*", target: "knowledge/general.json" }]),
});

export const ConfigSchema = z.object({
  llm: LLMSchema.default(() => LLMSchema.parse({})),
  transcriber: TranscriberSchema.default(() => TranscriberSchema.parse({})),
  output: OutputSchema.default(() => OutputSchema.parse({})),
  knowledge: KnowledgeSchema.default(() => KnowledgeSchema.parse({})),
});

export type Config = z.infer<typeof ConfigSchema>;

export function defaultConfig(): Config {
  return ConfigSchema.parse({});
}

export async function loadConfig(configPath?: string): Promise<Config> {
  if (configPath) {
    const { default: yaml } = await import("yaml");
    const { readFileSync } = await import("node:fs");
    const raw = yaml.parse(readFileSync(configPath, "utf-8"));
    return ConfigSchema.parse(raw);
  }

  const explorer = cosmiconfig("meetingather");
  const result = await explorer.search();
  if (result) {
    return ConfigSchema.parse(result.config);
  }

  return defaultConfig();
}
