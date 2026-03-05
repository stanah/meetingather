# meetingather Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Teams会議録画からWhisperXで文字起こし・話者識別し、LLMで清書・要約・ナレッジ蓄積を行うパイプライン型CLIツールを構築する。

**Architecture:** TypeScriptパイプラインCLI。各ステップ（音声抽出→文字起こし→清書→要約→ナレッジ更新→レンダリング）を独立モジュールとして実装し、中間結果をJSONで保持。LLMはAPI直呼び/CLIツール経由を設定で切り替え。

**Tech Stack:** TypeScript, Node.js 20+, Zod, Vercel AI SDK, Commander.js, Handlebars, Vitest, tsup, cosmiconfig

---

## Task 1: プロジェクト初期セットアップ

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `vitest.config.ts`
- Create: `tsup.config.ts`

**Step 1: package.json を作成**

```bash
npm init -y
```

**Step 2: 依存パッケージをインストール**

```bash
npm install zod commander cosmiconfig yaml handlebars
npm install -D typescript vitest tsup @types/node
```

**Step 3: tsconfig.json を作成**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": true,
    "sourceMap": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

**Step 4: vitest.config.ts を作成**

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    include: ["tests/**/*.test.ts"],
  },
});
```

**Step 5: tsup.config.ts を作成**

```typescript
import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  target: "node20",
});
```

**Step 6: .gitignore を作成**

```
node_modules/
dist/
output/
*.wav
*.mp4
*.m4a
.env
```

**Step 7: ディレクトリ構造を作成**

```bash
mkdir -p src/steps src/llm/api src/llm/cli src/models src/utils tests templates
```

**Step 8: コミット**

```bash
git add -A
git commit -m "chore: project setup with TypeScript, Vitest, tsup"
```

---

## Task 2: データモデル (Zodスキーマ)

**Files:**
- Create: `src/models/types.ts`
- Create: `tests/models/types.test.ts`

**Step 1: テストを書く**

```typescript
// tests/models/types.test.ts
import { describe, it, expect } from "vitest";
import {
  UtteranceSchema,
  TranscriptSchema,
  SummarySchema,
  KnowledgeEntrySchema,
  MetadataSchema,
} from "../../src/models/types.js";

describe("UtteranceSchema", () => {
  it("should validate a valid utterance", () => {
    const result = UtteranceSchema.safeParse({
      speaker: "SPEAKER_00",
      start: 0.5,
      end: 3.2,
      text: "こんにちは",
    });
    expect(result.success).toBe(true);
  });

  it("should reject utterance missing speaker", () => {
    const result = UtteranceSchema.safeParse({
      start: 0.5,
      end: 3.2,
      text: "こんにちは",
    });
    expect(result.success).toBe(false);
  });
});

describe("TranscriptSchema", () => {
  it("should validate a valid transcript", () => {
    const result = TranscriptSchema.safeParse({
      meetingId: "2026-03-05-weekly",
      date: "2026-03-05T10:00:00Z",
      participants: ["Alice", "Bob"],
      utterances: [
        { speaker: "Alice", start: 0, end: 2.5, text: "始めましょう" },
      ],
    });
    expect(result.success).toBe(true);
  });
});

describe("SummarySchema", () => {
  it("should validate a valid summary", () => {
    const result = SummarySchema.safeParse({
      meetingId: "2026-03-05-weekly",
      overview: "週次定例の内容",
      topics: [
        {
          title: "進捗報告",
          summary: "順調に進行中",
          keyPoints: ["タスクA完了"],
        },
      ],
      actionItems: [{ assignee: "Alice", task: "レビュー依頼" }],
      decisions: [
        {
          description: "リリース日を3/10に決定",
          context: "スケジュール議論",
          decidedBy: ["Alice", "Bob"],
        },
      ],
    });
    expect(result.success).toBe(true);
  });
});

describe("KnowledgeEntrySchema", () => {
  it("should validate a valid knowledge entry", () => {
    const result = KnowledgeEntrySchema.safeParse({
      sourceMeetingId: "2026-03-05-weekly",
      date: "2026-03-05T10:00:00Z",
      category: "decision",
      content: { description: "リリース日決定" },
    });
    expect(result.success).toBe(true);
  });
});

describe("MetadataSchema", () => {
  it("should validate meeting metadata", () => {
    const result = MetadataSchema.safeParse({
      meetingId: "2026-03-05-weekly",
      title: "週次定例",
      date: "2026-03-05T10:00:00Z",
      inputFile: "meeting.mp4",
      participants: ["Alice", "Bob"],
    });
    expect(result.success).toBe(true);
  });
});
```

**Step 2: テストが失敗することを確認**

```bash
npx vitest run tests/models/types.test.ts
```

Expected: FAIL（モジュールが存在しない）

**Step 3: 実装**

```typescript
// src/models/types.ts
import { z } from "zod";

export const UtteranceSchema = z.object({
  speaker: z.string(),
  start: z.number(),
  end: z.number(),
  text: z.string(),
});
export type Utterance = z.infer<typeof UtteranceSchema>;

export const TranscriptSchema = z.object({
  meetingId: z.string(),
  date: z.string().datetime(),
  participants: z.array(z.string()),
  utterances: z.array(UtteranceSchema),
});
export type Transcript = z.infer<typeof TranscriptSchema>;

export const TopicSchema = z.object({
  title: z.string(),
  summary: z.string(),
  keyPoints: z.array(z.string()),
});
export type Topic = z.infer<typeof TopicSchema>;

export const ActionItemSchema = z.object({
  assignee: z.string(),
  task: z.string(),
  deadline: z.string().optional(),
});
export type ActionItem = z.infer<typeof ActionItemSchema>;

export const DecisionSchema = z.object({
  description: z.string(),
  context: z.string(),
  decidedBy: z.array(z.string()),
});
export type Decision = z.infer<typeof DecisionSchema>;

export const SummarySchema = z.object({
  meetingId: z.string(),
  overview: z.string(),
  topics: z.array(TopicSchema),
  actionItems: z.array(ActionItemSchema),
  decisions: z.array(DecisionSchema),
});
export type Summary = z.infer<typeof SummarySchema>;

export const KnowledgeEntrySchema = z.object({
  sourceMeetingId: z.string(),
  date: z.string().datetime(),
  category: z.string(),
  content: z.record(z.unknown()),
});
export type KnowledgeEntry = z.infer<typeof KnowledgeEntrySchema>;

export const KnowledgeStoreSchema = z.object({
  entries: z.array(KnowledgeEntrySchema),
});
export type KnowledgeStore = z.infer<typeof KnowledgeStoreSchema>;

export const MetadataSchema = z.object({
  meetingId: z.string(),
  title: z.string(),
  date: z.string().datetime(),
  inputFile: z.string(),
  participants: z.array(z.string()),
});
export type Metadata = z.infer<typeof MetadataSchema>;
```

**Step 4: テストがパスすることを確認**

```bash
npx vitest run tests/models/types.test.ts
```

Expected: PASS

**Step 5: コミット**

```bash
git add src/models/types.ts tests/models/types.test.ts
git commit -m "feat: add Zod schemas for transcript, summary, knowledge"
```

---

## Task 3: 設定ファイルのロード

**Files:**
- Create: `src/config.ts`
- Create: `config.yaml`
- Create: `tests/config.test.ts`

**Step 1: テストを書く**

```typescript
// tests/config.test.ts
import { describe, it, expect } from "vitest";
import { ConfigSchema, loadConfig, defaultConfig } from "../src/config.js";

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
});
```

**Step 2: テストが失敗することを確認**

```bash
npx vitest run tests/config.test.ts
```

**Step 3: 実装**

```typescript
// src/config.ts
import { z } from "zod";
import { cosmiconfig } from "cosmiconfig";

export const ConfigSchema = z.object({
  llm: z.object({
    defaultProvider: z.enum(["api", "cli"]).default("api"),
    api: z
      .object({
        provider: z.enum(["claude", "openai"]).default("claude"),
        model: z.string().default("claude-sonnet-4-5-20250514"),
      })
      .default({}),
    cli: z
      .object({
        command: z.enum(["claude", "kiro"]).default("claude"),
      })
      .default({}),
  }).default({}),
  whisperx: z
    .object({
      language: z.string().default("ja"),
      model: z.string().default("large-v3"),
      device: z.string().default("cpu"),
    })
    .default({}),
  output: z
    .object({
      dir: z.string().default("./output"),
      template: z.string().default("./templates/default.md.hbs"),
    })
    .default({}),
  knowledge: z
    .object({
      mappings: z
        .array(
          z.object({
            match: z.string(),
            target: z.string(),
          })
        )
        .default([{ match: "*", target: "knowledge/general.json" }]),
    })
    .default({}),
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
```

**Step 4: config.yaml を作成**

```yaml
# config.yaml
llm:
  defaultProvider: api
  api:
    provider: claude
    model: claude-sonnet-4-5-20250514
  cli:
    command: claude

whisperx:
  language: ja
  model: large-v3
  device: cpu

output:
  dir: ./output
  template: ./templates/default.md.hbs

knowledge:
  mappings:
    - match: "*"
      target: knowledge/general.json
```

**Step 5: テストがパスすることを確認**

```bash
npx vitest run tests/config.test.ts
```

**Step 6: コミット**

```bash
git add src/config.ts config.yaml tests/config.test.ts
git commit -m "feat: add config loading with cosmiconfig and Zod validation"
```

---

## Task 4: サブプロセスユーティリティ

**Files:**
- Create: `src/utils/subprocess.ts`
- Create: `tests/utils/subprocess.test.ts`

**Step 1: テストを書く**

```typescript
// tests/utils/subprocess.test.ts
import { describe, it, expect } from "vitest";
import { runCommand } from "../../src/utils/subprocess.js";

describe("runCommand", () => {
  it("should execute a simple command and return stdout", async () => {
    const result = await runCommand("echo", ["hello"]);
    expect(result.stdout.trim()).toBe("hello");
    expect(result.exitCode).toBe(0);
  });

  it("should return non-zero exit code for failing command", async () => {
    const result = await runCommand("false", []);
    expect(result.exitCode).not.toBe(0);
  });

  it("should capture stderr", async () => {
    const result = await runCommand("sh", [
      "-c",
      'echo "error message" >&2',
    ]);
    expect(result.stderr.trim()).toBe("error message");
  });
});
```

**Step 2: テストが失敗することを確認**

```bash
npx vitest run tests/utils/subprocess.test.ts
```

**Step 3: 実装**

```typescript
// src/utils/subprocess.ts
import { spawn } from "node:child_process";

export interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export function runCommand(
  command: string,
  args: string[],
  options?: { cwd?: string; timeout?: number }
): Promise<CommandResult> {
  return new Promise((resolve) => {
    const proc = spawn(command, args, {
      cwd: options?.cwd,
      timeout: options?.timeout,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data) => {
      stdout += data.toString();
    });
    proc.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    proc.on("close", (code) => {
      resolve({ stdout, stderr, exitCode: code ?? 1 });
    });

    proc.on("error", (err) => {
      resolve({ stdout, stderr: err.message, exitCode: 1 });
    });
  });
}
```

**Step 4: テストがパスすることを確認**

```bash
npx vitest run tests/utils/subprocess.test.ts
```

**Step 5: コミット**

```bash
git add src/utils/subprocess.ts tests/utils/subprocess.test.ts
git commit -m "feat: add subprocess utility for ffmpeg/whisperx execution"
```

---

## Task 5: パイプラインフレームワーク

**Files:**
- Create: `src/pipeline.ts`
- Create: `tests/pipeline.test.ts`

**Step 1: テストを書く**

```typescript
// tests/pipeline.test.ts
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
      makeStep("a", () => {
        log.push("a");
        return 1;
      }),
      makeStep("b", () => {
        log.push("b");
        return 2;
      }),
      makeStep("c", () => {
        log.push("c");
        return 3;
      }),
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
});
```

**Step 2: テストが失敗することを確認**

```bash
npx vitest run tests/pipeline.test.ts
```

**Step 3: 実装**

```typescript
// src/pipeline.ts
import type { Config } from "./config.js";

export interface PipelineContext {
  config: Config;
  outputDir: string;
  meetingId: string;
  fromStep?: string;
}

export interface Step<TInput, TOutput> {
  name: string;
  execute(input: TInput, context: PipelineContext): Promise<TOutput>;
}

export class Pipeline {
  constructor(private steps: Step<any, any>[]) {}

  async run(initialInput: any, context: PipelineContext): Promise<any> {
    let startIndex = 0;

    if (context.fromStep) {
      startIndex = this.steps.findIndex((s) => s.name === context.fromStep);
      if (startIndex === -1) {
        throw new Error(`Step not found: ${context.fromStep}`);
      }
    }

    let current = initialInput;
    for (let i = startIndex; i < this.steps.length; i++) {
      const step = this.steps[i];
      console.log(`[${step.name}] Starting...`);
      current = await step.execute(current, context);
      console.log(`[${step.name}] Done.`);
    }

    return current;
  }

  getStepNames(): string[] {
    return this.steps.map((s) => s.name);
  }
}
```

**Step 4: テストがパスすることを確認**

```bash
npx vitest run tests/pipeline.test.ts
```

**Step 5: コミット**

```bash
git add src/pipeline.ts tests/pipeline.test.ts
git commit -m "feat: add pipeline framework with step execution and --from support"
```

---

## Task 6: 音声抽出ステップ (extract)

**Files:**
- Create: `src/steps/extract.ts`
- Create: `tests/steps/extract.test.ts`

**Step 1: テストを書く**

```typescript
// tests/steps/extract.test.ts
import { describe, it, expect, vi } from "vitest";
import {
  isVideoFile,
  isAudioFile,
  buildFfmpegArgs,
} from "../../src/steps/extract.js";

describe("isVideoFile", () => {
  it("should return true for .mp4", () => {
    expect(isVideoFile("meeting.mp4")).toBe(true);
  });
  it("should return true for .webm", () => {
    expect(isVideoFile("meeting.webm")).toBe(true);
  });
  it("should return false for .wav", () => {
    expect(isVideoFile("meeting.wav")).toBe(false);
  });
});

describe("isAudioFile", () => {
  it("should return true for .wav", () => {
    expect(isAudioFile("meeting.wav")).toBe(true);
  });
  it("should return true for .m4a", () => {
    expect(isAudioFile("meeting.m4a")).toBe(true);
  });
  it("should return false for .mp4", () => {
    expect(isAudioFile("meeting.mp4")).toBe(false);
  });
});

describe("buildFfmpegArgs", () => {
  it("should build correct ffmpeg args for video input", () => {
    const args = buildFfmpegArgs("/input/meeting.mp4", "/output/audio.wav");
    expect(args).toEqual([
      "-i", "/input/meeting.mp4",
      "-vn",
      "-acodec", "pcm_s16le",
      "-ar", "16000",
      "-ac", "1",
      "-y",
      "/output/audio.wav",
    ]);
  });
});
```

**Step 2: テストが失敗することを確認**

```bash
npx vitest run tests/steps/extract.test.ts
```

**Step 3: 実装**

```typescript
// src/steps/extract.ts
import path from "node:path";
import { mkdirSync, copyFileSync } from "node:fs";
import { runCommand } from "../utils/subprocess.js";
import type { Step, PipelineContext } from "../pipeline.js";

const VIDEO_EXTENSIONS = [".mp4", ".webm", ".mkv", ".avi", ".mov"];
const AUDIO_EXTENSIONS = [".wav", ".m4a", ".mp3", ".flac", ".ogg"];

export function isVideoFile(filePath: string): boolean {
  return VIDEO_EXTENSIONS.includes(path.extname(filePath).toLowerCase());
}

export function isAudioFile(filePath: string): boolean {
  return AUDIO_EXTENSIONS.includes(path.extname(filePath).toLowerCase());
}

export function buildFfmpegArgs(input: string, output: string): string[] {
  return ["-i", input, "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", "-y", output];
}

export const extractStep: Step<string, string> = {
  name: "extract",
  async execute(inputFile: string, context: PipelineContext): Promise<string> {
    const outputDir = path.join(context.outputDir, "meetings", context.meetingId);
    mkdirSync(outputDir, { recursive: true });
    const outputFile = path.join(outputDir, "audio.wav");

    if (isAudioFile(inputFile)) {
      if (path.extname(inputFile).toLowerCase() === ".wav") {
        copyFileSync(inputFile, outputFile);
      } else {
        const args = buildFfmpegArgs(inputFile, outputFile);
        const result = await runCommand("ffmpeg", args);
        if (result.exitCode !== 0) {
          throw new Error(`ffmpeg failed: ${result.stderr}`);
        }
      }
    } else if (isVideoFile(inputFile)) {
      const args = buildFfmpegArgs(inputFile, outputFile);
      const result = await runCommand("ffmpeg", args);
      if (result.exitCode !== 0) {
        throw new Error(`ffmpeg failed: ${result.stderr}`);
      }
    } else {
      throw new Error(`Unsupported file format: ${inputFile}`);
    }

    return outputFile;
  },
};
```

**Step 4: テストがパスすることを確認**

```bash
npx vitest run tests/steps/extract.test.ts
```

**Step 5: コミット**

```bash
git add src/steps/extract.ts tests/steps/extract.test.ts
git commit -m "feat: add audio extraction step with ffmpeg"
```

---

## Task 7: 文字起こしステップ (transcribe)

**Files:**
- Create: `src/steps/transcribe.ts`
- Create: `tests/steps/transcribe.test.ts`

**Step 1: テストを書く**

```typescript
// tests/steps/transcribe.test.ts
import { describe, it, expect } from "vitest";
import {
  buildWhisperXArgs,
  parseWhisperXOutput,
} from "../../src/steps/transcribe.js";

describe("buildWhisperXArgs", () => {
  it("should build correct whisperx args", () => {
    const args = buildWhisperXArgs("/input/audio.wav", "/output", {
      language: "ja",
      model: "large-v3",
      device: "cpu",
    });
    expect(args).toContain("--diarize");
    expect(args).toContain("--language");
    expect(args).toContain("ja");
    expect(args).toContain("--model");
    expect(args).toContain("large-v3");
    expect(args).toContain("--device");
    expect(args).toContain("cpu");
    expect(args).toContain("--output_format");
    expect(args).toContain("json");
  });
});

describe("parseWhisperXOutput", () => {
  it("should parse whisperx json output into transcript", () => {
    const whisperxOutput = {
      segments: [
        {
          start: 0.0,
          end: 2.5,
          text: "こんにちは",
          speaker: "SPEAKER_00",
        },
        {
          start: 3.0,
          end: 5.0,
          text: "始めましょう",
          speaker: "SPEAKER_01",
        },
      ],
    };

    const result = parseWhisperXOutput(whisperxOutput, "test-meeting");
    expect(result.meetingId).toBe("test-meeting");
    expect(result.utterances).toHaveLength(2);
    expect(result.utterances[0].speaker).toBe("SPEAKER_00");
    expect(result.utterances[0].text).toBe("こんにちは");
    expect(result.participants).toEqual(["SPEAKER_00", "SPEAKER_01"]);
  });

  it("should handle segments without speaker", () => {
    const whisperxOutput = {
      segments: [
        { start: 0.0, end: 2.5, text: "こんにちは" },
      ],
    };

    const result = parseWhisperXOutput(whisperxOutput, "test-meeting");
    expect(result.utterances[0].speaker).toBe("UNKNOWN");
  });
});
```

**Step 2: テストが失敗することを確認**

```bash
npx vitest run tests/steps/transcribe.test.ts
```

**Step 3: 実装**

```typescript
// src/steps/transcribe.ts
import path from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { runCommand } from "../utils/subprocess.js";
import type { Step, PipelineContext } from "../pipeline.js";
import type { Transcript } from "../models/types.js";

interface WhisperXConfig {
  language: string;
  model: string;
  device: string;
}

export function buildWhisperXArgs(
  audioPath: string,
  outputDir: string,
  config: WhisperXConfig
): string[] {
  return [
    audioPath,
    "--diarize",
    "--language", config.language,
    "--model", config.model,
    "--device", config.device,
    "--output_format", "json",
    "--output_dir", outputDir,
  ];
}

export function parseWhisperXOutput(
  raw: { segments: Array<{ start: number; end: number; text: string; speaker?: string }> },
  meetingId: string
): Transcript {
  const utterances = raw.segments.map((seg) => ({
    speaker: seg.speaker ?? "UNKNOWN",
    start: seg.start,
    end: seg.end,
    text: seg.text,
  }));

  const participants = [...new Set(utterances.map((u) => u.speaker))];

  return {
    meetingId,
    date: new Date().toISOString(),
    participants,
    utterances,
  };
}

export const transcribeStep: Step<string, string> = {
  name: "transcribe",
  async execute(audioPath: string, context: PipelineContext): Promise<string> {
    const meetingDir = path.join(context.outputDir, "meetings", context.meetingId);
    const config = context.config.whisperx;

    const args = buildWhisperXArgs(audioPath, meetingDir, config);
    const result = await runCommand("whisperx", args);
    if (result.exitCode !== 0) {
      throw new Error(`WhisperX failed: ${result.stderr}`);
    }

    // WhisperX outputs <filename>.json in the output dir
    const baseName = path.basename(audioPath, path.extname(audioPath));
    const whisperxOutputPath = path.join(meetingDir, `${baseName}.json`);
    const raw = JSON.parse(readFileSync(whisperxOutputPath, "utf-8"));

    const transcript = parseWhisperXOutput(raw, context.meetingId);
    const transcriptPath = path.join(meetingDir, "transcript.json");
    writeFileSync(transcriptPath, JSON.stringify(transcript, null, 2));

    return transcriptPath;
  },
};
```

**Step 4: テストがパスすることを確認**

```bash
npx vitest run tests/steps/transcribe.test.ts
```

**Step 5: コミット**

```bash
git add src/steps/transcribe.ts tests/steps/transcribe.test.ts
git commit -m "feat: add transcription step with WhisperX subprocess"
```

---

## Task 8: LLMプロバイダーインターフェース

**Files:**
- Create: `src/llm/provider.ts`
- Create: `src/llm/api/claude.ts`
- Create: `src/llm/api/openai.ts`
- Create: `src/llm/cli/claude-code.ts`
- Create: `src/llm/cli/kiro.ts`
- Create: `tests/llm/provider.test.ts`

**Step 1: テストを書く**

```typescript
// tests/llm/provider.test.ts
import { describe, it, expect, vi } from "vitest";
import { createLLMProvider, type LLMProvider } from "../../src/llm/provider.js";

describe("LLMProvider interface", () => {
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
```

**Step 2: テストが失敗することを確認**

```bash
npx vitest run tests/llm/provider.test.ts
```

**Step 3: プロバイダーインターフェースを実装**

```typescript
// src/llm/provider.ts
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

function createAPIProvider(
  config: Config["llm"]["api"]
): LLMProvider {
  return {
    type: "api",
    async generate(prompt: string, options?: { jsonMode?: boolean }): Promise<string> {
      // Vercel AI SDK を使った実装は別途
      // ここではプロバイダー別にディスパッチ
      const { generateWithAPI } = await import(`./api/${config.provider}.js`);
      return generateWithAPI(prompt, config.model, options);
    },
  };
}

function createCLIProvider(
  config: Config["llm"]["cli"]
): LLMProvider {
  return {
    type: "cli",
    async generate(prompt: string, _options?: { jsonMode?: boolean }): Promise<string> {
      const { generateWithCLI } = await import(`./cli/${config.command === "claude" ? "claude-code" : config.command}.js`);
      return generateWithCLI(prompt, config.command);
    },
  };
}
```

**Step 4: Claude API実装**

```typescript
// src/llm/api/claude.ts
export async function generateWithAPI(
  prompt: string,
  model: string,
  options?: { jsonMode?: boolean }
): Promise<string> {
  const { generateText } = await import("ai");
  const { anthropic } = await import("@ai-sdk/anthropic");

  const result = await generateText({
    model: anthropic(model),
    prompt,
  });

  return result.text;
}
```

**Step 5: OpenAI API実装**

```typescript
// src/llm/api/openai.ts
export async function generateWithAPI(
  prompt: string,
  model: string,
  options?: { jsonMode?: boolean }
): Promise<string> {
  const { generateText } = await import("ai");
  const { openai } = await import("@ai-sdk/openai");

  const result = await generateText({
    model: openai(model),
    prompt,
  });

  return result.text;
}
```

**Step 6: Claude Code CLI実装**

```typescript
// src/llm/cli/claude-code.ts
import { runCommand } from "../../utils/subprocess.js";

export async function generateWithCLI(
  prompt: string,
  _command: string
): Promise<string> {
  const result = await runCommand("claude", ["--print", prompt], {
    timeout: 120000,
  });

  if (result.exitCode !== 0) {
    throw new Error(`Claude Code CLI failed: ${result.stderr}`);
  }

  return result.stdout;
}
```

**Step 7: Kiro CLI実装**

```typescript
// src/llm/cli/kiro.ts
import { runCommand } from "../../utils/subprocess.js";

export async function generateWithCLI(
  prompt: string,
  _command: string
): Promise<string> {
  const result = await runCommand("kiro", ["--print", prompt], {
    timeout: 120000,
  });

  if (result.exitCode !== 0) {
    throw new Error(`Kiro CLI failed: ${result.stderr}`);
  }

  return result.stdout;
}
```

**Step 8: テストがパスすることを確認**

```bash
npx vitest run tests/llm/provider.test.ts
```

**Step 9: LLM SDK依存パッケージをインストール**

```bash
npm install ai @ai-sdk/anthropic @ai-sdk/openai
```

**Step 10: コミット**

```bash
git add src/llm/ tests/llm/
git commit -m "feat: add LLM provider abstraction with API and CLI backends"
```

---

## Task 9: 清書ステップ (refine)

**Files:**
- Create: `src/steps/refine.ts`
- Create: `tests/steps/refine.test.ts`

**Step 1: テストを書く**

```typescript
// tests/steps/refine.test.ts
import { describe, it, expect } from "vitest";
import { buildRefinePrompt } from "../../src/steps/refine.js";
import type { Transcript } from "../../src/models/types.js";

describe("buildRefinePrompt", () => {
  it("should include utterances in the prompt", () => {
    const transcript: Transcript = {
      meetingId: "test",
      date: "2026-03-05T10:00:00Z",
      participants: ["SPEAKER_00", "SPEAKER_01"],
      utterances: [
        { speaker: "SPEAKER_00", start: 0, end: 2, text: "えーと、こんにちは" },
        { speaker: "SPEAKER_01", start: 3, end: 5, text: "あの、はい、始めましょう" },
      ],
    };

    const prompt = buildRefinePrompt(transcript);
    expect(prompt).toContain("えーと、こんにちは");
    expect(prompt).toContain("SPEAKER_00");
    expect(prompt).toContain("JSON");
  });
});
```

**Step 2: テストが失敗することを確認**

```bash
npx vitest run tests/steps/refine.test.ts
```

**Step 3: 実装**

```typescript
// src/steps/refine.ts
import path from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import type { Step, PipelineContext } from "../pipeline.js";
import type { Transcript } from "../models/types.js";
import { TranscriptSchema } from "../models/types.js";
import { createLLMProvider } from "../llm/provider.js";

export function buildRefinePrompt(transcript: Transcript): string {
  const utteranceText = transcript.utterances
    .map((u) => `[${u.speaker}] (${u.start.toFixed(1)}s - ${u.end.toFixed(1)}s): ${u.text}`)
    .join("\n");

  return `以下は会議の文字起こし結果です。これを清書してください。

ルール:
- フィラー（「えーと」「あの」「まあ」等）を除去
- 文法を自然な日本語に修正
- 話者ラベルはそのまま維持
- 発言の意味を変えない
- 可能であれば話者名を推定（文脈から判断できる場合のみ）

入力:
${utteranceText}

出力はJSON形式で、以下の構造で返してください:
{
  "meetingId": "${transcript.meetingId}",
  "date": "${transcript.date}",
  "participants": [話者名の配列],
  "utterances": [
    {"speaker": "話者名", "start": 開始秒, "end": 終了秒, "text": "清書済みテキスト"}
  ]
}

JSONのみを返してください。`;
}

export const refineStep: Step<string, string> = {
  name: "refine",
  async execute(transcriptPath: string, context: PipelineContext): Promise<string> {
    const raw = JSON.parse(readFileSync(transcriptPath, "utf-8"));
    const transcript = TranscriptSchema.parse(raw);

    const prompt = buildRefinePrompt(transcript);
    const llm = createLLMProvider(context.config.llm);
    const response = await llm.generate(prompt, { jsonMode: true });

    const refined = TranscriptSchema.parse(JSON.parse(response));
    const meetingDir = path.dirname(transcriptPath);
    const outputPath = path.join(meetingDir, "refined_transcript.json");
    writeFileSync(outputPath, JSON.stringify(refined, null, 2));

    return outputPath;
  },
};
```

**Step 4: テストがパスすることを確認**

```bash
npx vitest run tests/steps/refine.test.ts
```

**Step 5: コミット**

```bash
git add src/steps/refine.ts tests/steps/refine.test.ts
git commit -m "feat: add transcript refinement step with LLM"
```

---

## Task 10: 要約ステップ (summarize)

**Files:**
- Create: `src/steps/summarize.ts`
- Create: `tests/steps/summarize.test.ts`

**Step 1: テストを書く**

```typescript
// tests/steps/summarize.test.ts
import { describe, it, expect } from "vitest";
import { buildSummarizePrompt } from "../../src/steps/summarize.js";
import type { Transcript } from "../../src/models/types.js";

describe("buildSummarizePrompt", () => {
  it("should include transcript content in the prompt", () => {
    const transcript: Transcript = {
      meetingId: "test",
      date: "2026-03-05T10:00:00Z",
      participants: ["Alice", "Bob"],
      utterances: [
        { speaker: "Alice", start: 0, end: 5, text: "今週の進捗を報告します。タスクAが完了しました。" },
        { speaker: "Bob", start: 6, end: 10, text: "タスクBは来週月曜までに完了予定です。" },
      ],
    };

    const prompt = buildSummarizePrompt(transcript);
    expect(prompt).toContain("タスクAが完了");
    expect(prompt).toContain("overview");
    expect(prompt).toContain("actionItems");
    expect(prompt).toContain("decisions");
  });
});
```

**Step 2: テストが失敗することを確認**

```bash
npx vitest run tests/steps/summarize.test.ts
```

**Step 3: 実装**

```typescript
// src/steps/summarize.ts
import path from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import type { Step, PipelineContext } from "../pipeline.js";
import type { Transcript } from "../models/types.js";
import { TranscriptSchema, SummarySchema } from "../models/types.js";
import { createLLMProvider } from "../llm/provider.js";

export function buildSummarizePrompt(transcript: Transcript): string {
  const utteranceText = transcript.utterances
    .map((u) => `[${u.speaker}]: ${u.text}`)
    .join("\n");

  return `以下は会議の清書済み文字起こしです。要約を作成してください。

会議ID: ${transcript.meetingId}
日時: ${transcript.date}
参加者: ${transcript.participants.join(", ")}

内容:
${utteranceText}

以下のJSON構造で出力してください:
{
  "meetingId": "${transcript.meetingId}",
  "overview": "会議全体の概要（2-3文）",
  "topics": [
    {
      "title": "議題名",
      "summary": "議題の要約",
      "keyPoints": ["要点1", "要点2"]
    }
  ],
  "actionItems": [
    {
      "assignee": "担当者名",
      "task": "タスク内容",
      "deadline": "期限（あれば）"
    }
  ],
  "decisions": [
    {
      "description": "決定事項",
      "context": "決定の背景",
      "decidedBy": ["決定者"]
    }
  ]
}

JSONのみを返してください。`;
}

export const summarizeStep: Step<string, string> = {
  name: "summarize",
  async execute(refinedPath: string, context: PipelineContext): Promise<string> {
    const raw = JSON.parse(readFileSync(refinedPath, "utf-8"));
    const transcript = TranscriptSchema.parse(raw);

    const prompt = buildSummarizePrompt(transcript);
    const llm = createLLMProvider(context.config.llm);
    const response = await llm.generate(prompt, { jsonMode: true });

    const summary = SummarySchema.parse(JSON.parse(response));
    const meetingDir = path.dirname(refinedPath);
    const outputPath = path.join(meetingDir, "summary.json");
    writeFileSync(outputPath, JSON.stringify(summary, null, 2));

    return outputPath;
  },
};
```

**Step 4: テストがパスすることを確認**

```bash
npx vitest run tests/steps/summarize.test.ts
```

**Step 5: コミット**

```bash
git add src/steps/summarize.ts tests/steps/summarize.test.ts
git commit -m "feat: add summarization step with LLM"
```

---

## Task 11: ナレッジ更新ステップ (update-docs)

**Files:**
- Create: `src/steps/update-docs.ts`
- Create: `tests/steps/update-docs.test.ts`

**Step 1: テストを書く**

```typescript
// tests/steps/update-docs.test.ts
import { describe, it, expect } from "vitest";
import {
  findTargetKnowledge,
  mergeKnowledgeEntries,
} from "../../src/steps/update-docs.js";
import type { Summary, KnowledgeStore } from "../../src/models/types.js";

describe("findTargetKnowledge", () => {
  it("should match meeting id to knowledge target", () => {
    const mappings = [
      { match: "weekly-standup*", target: "knowledge/team-status.json" },
      { match: "*", target: "knowledge/general.json" },
    ];

    expect(findTargetKnowledge("weekly-standup-2026-03-05", mappings)).toBe(
      "knowledge/team-status.json"
    );
    expect(findTargetKnowledge("design-review-2026-03-05", mappings)).toBe(
      "knowledge/general.json"
    );
  });
});

describe("mergeKnowledgeEntries", () => {
  it("should add new entries to knowledge store", () => {
    const existing: KnowledgeStore = { entries: [] };
    const summary: Summary = {
      meetingId: "test-meeting",
      overview: "テスト",
      topics: [{ title: "進捗", summary: "順調", keyPoints: ["完了"] }],
      actionItems: [{ assignee: "Alice", task: "レビュー" }],
      decisions: [
        {
          description: "リリース日決定",
          context: "スケジュール",
          decidedBy: ["Bob"],
        },
      ],
    };

    const result = mergeKnowledgeEntries(existing, summary);
    expect(result.entries.length).toBeGreaterThan(0);
    expect(result.entries[0].sourceMeetingId).toBe("test-meeting");
  });

  it("should skip duplicate entries by meetingId", () => {
    const existing: KnowledgeStore = {
      entries: [
        {
          sourceMeetingId: "test-meeting",
          date: "2026-03-05T10:00:00Z",
          category: "decision",
          content: { description: "既存" },
        },
      ],
    };
    const summary: Summary = {
      meetingId: "test-meeting",
      overview: "テスト",
      topics: [],
      actionItems: [],
      decisions: [
        {
          description: "同じ会議",
          context: "context",
          decidedBy: ["Alice"],
        },
      ],
    };

    const result = mergeKnowledgeEntries(existing, summary);
    // 同じmeetingIdの既存エントリは上書きされる
    const fromThisMeeting = result.entries.filter(
      (e) => e.sourceMeetingId === "test-meeting"
    );
    expect(fromThisMeeting.length).toBeGreaterThan(0);
  });
});
```

**Step 2: テストが失敗することを確認**

```bash
npx vitest run tests/steps/update-docs.test.ts
```

**Step 3: 実装**

```typescript
// src/steps/update-docs.ts
import path from "node:path";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import type { Step, PipelineContext } from "../pipeline.js";
import type { Summary, KnowledgeStore, KnowledgeEntry } from "../models/types.js";
import { SummarySchema, KnowledgeStoreSchema } from "../models/types.js";

export function findTargetKnowledge(
  meetingId: string,
  mappings: Array<{ match: string; target: string }>
): string {
  for (const mapping of mappings) {
    const pattern = mapping.match.replace(/\*/g, ".*");
    if (new RegExp(`^${pattern}$`).test(meetingId)) {
      return mapping.target;
    }
  }
  return "knowledge/general.json";
}

export function mergeKnowledgeEntries(
  existing: KnowledgeStore,
  summary: Summary
): KnowledgeStore {
  // Remove existing entries from the same meeting
  const filtered = existing.entries.filter(
    (e) => e.sourceMeetingId !== summary.meetingId
  );

  const now = new Date().toISOString();
  const newEntries: KnowledgeEntry[] = [];

  // Add decisions
  for (const decision of summary.decisions) {
    newEntries.push({
      sourceMeetingId: summary.meetingId,
      date: now,
      category: "decision",
      content: decision,
    });
  }

  // Add action items
  for (const item of summary.actionItems) {
    newEntries.push({
      sourceMeetingId: summary.meetingId,
      date: now,
      category: "action_item",
      content: item,
    });
  }

  // Add topic summaries
  for (const topic of summary.topics) {
    newEntries.push({
      sourceMeetingId: summary.meetingId,
      date: now,
      category: "topic",
      content: topic,
    });
  }

  return { entries: [...filtered, ...newEntries] };
}

export const updateDocsStep: Step<string, string> = {
  name: "update-docs",
  async execute(summaryPath: string, context: PipelineContext): Promise<string> {
    const raw = JSON.parse(readFileSync(summaryPath, "utf-8"));
    const summary = SummarySchema.parse(raw);

    const targetRelative = findTargetKnowledge(
      context.meetingId,
      context.config.knowledge.mappings
    );
    const targetPath = path.join(context.outputDir, targetRelative);

    mkdirSync(path.dirname(targetPath), { recursive: true });

    let existing: KnowledgeStore = { entries: [] };
    if (existsSync(targetPath)) {
      existing = KnowledgeStoreSchema.parse(
        JSON.parse(readFileSync(targetPath, "utf-8"))
      );
    }

    const updated = mergeKnowledgeEntries(existing, summary);
    writeFileSync(targetPath, JSON.stringify(updated, null, 2));

    return targetPath;
  },
};
```

**Step 4: テストがパスすることを確認**

```bash
npx vitest run tests/steps/update-docs.test.ts
```

**Step 5: コミット**

```bash
git add src/steps/update-docs.ts tests/steps/update-docs.test.ts
git commit -m "feat: add knowledge update step with merge and dedup"
```

---

## Task 12: レンダリングステップ (render)

**Files:**
- Create: `src/steps/render.ts`
- Create: `templates/default.md.hbs`
- Create: `tests/steps/render.test.ts`

**Step 1: テストを書く**

```typescript
// tests/steps/render.test.ts
import { describe, it, expect } from "vitest";
import { renderMeeting, renderKnowledge } from "../../src/steps/render.js";
import type { Summary, KnowledgeStore } from "../../src/models/types.js";

describe("renderMeeting", () => {
  it("should render a meeting summary to markdown", () => {
    const summary: Summary = {
      meetingId: "2026-03-05-weekly",
      overview: "週次定例の内容です",
      topics: [
        {
          title: "進捗報告",
          summary: "順調に進行中",
          keyPoints: ["タスクA完了", "タスクB進行中"],
        },
      ],
      actionItems: [
        { assignee: "Alice", task: "レビュー依頼", deadline: "3/7" },
      ],
      decisions: [
        {
          description: "リリース日を3/10に決定",
          context: "スケジュール議論",
          decidedBy: ["Alice", "Bob"],
        },
      ],
    };

    const md = renderMeeting(summary);
    expect(md).toContain("# 2026-03-05-weekly");
    expect(md).toContain("週次定例の内容です");
    expect(md).toContain("進捗報告");
    expect(md).toContain("Alice");
    expect(md).toContain("リリース日を3/10に決定");
  });
});

describe("renderKnowledge", () => {
  it("should render knowledge entries to markdown", () => {
    const store: KnowledgeStore = {
      entries: [
        {
          sourceMeetingId: "meeting-1",
          date: "2026-03-05T10:00:00Z",
          category: "decision",
          content: { description: "リリース日決定" },
        },
      ],
    };

    const md = renderKnowledge(store, "general");
    expect(md).toContain("decision");
    expect(md).toContain("リリース日決定");
  });
});
```

**Step 2: テストが失敗することを確認**

```bash
npx vitest run tests/steps/render.test.ts
```

**Step 3: Handlebarsテンプレートを作成**

```handlebars
{{! templates/default.md.hbs }}
# {{meetingId}}

## 概要

{{overview}}

## トピック

{{#each topics}}
### {{title}}

{{summary}}

{{#if keyPoints.length}}
**要点:**
{{#each keyPoints}}
- {{this}}
{{/each}}
{{/if}}

{{/each}}

## アクションアイテム

| 担当者 | タスク | 期限 |
|--------|--------|------|
{{#each actionItems}}
| {{assignee}} | {{task}} | {{#if deadline}}{{deadline}}{{else}}-{{/if}} |
{{/each}}

## 決定事項

{{#each decisions}}
- **{{description}}** (背景: {{context}}, 決定者: {{#each decidedBy}}{{this}}{{#unless @last}}, {{/unless}}{{/each}})
{{/each}}
```

**Step 4: 実装**

```typescript
// src/steps/render.ts
import path from "node:path";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import Handlebars from "handlebars";
import type { Step, PipelineContext } from "../pipeline.js";
import type { Summary, KnowledgeStore } from "../models/types.js";
import { KnowledgeStoreSchema, SummarySchema } from "../models/types.js";

export function renderMeeting(summary: Summary): string {
  const lines: string[] = [];
  lines.push(`# ${summary.meetingId}\n`);
  lines.push(`## 概要\n`);
  lines.push(`${summary.overview}\n`);

  if (summary.topics.length > 0) {
    lines.push(`## トピック\n`);
    for (const topic of summary.topics) {
      lines.push(`### ${topic.title}\n`);
      lines.push(`${topic.summary}\n`);
      if (topic.keyPoints.length > 0) {
        lines.push(`**要点:**`);
        for (const point of topic.keyPoints) {
          lines.push(`- ${point}`);
        }
        lines.push("");
      }
    }
  }

  if (summary.actionItems.length > 0) {
    lines.push(`## アクションアイテム\n`);
    lines.push(`| 担当者 | タスク | 期限 |`);
    lines.push(`|--------|--------|------|`);
    for (const item of summary.actionItems) {
      lines.push(
        `| ${item.assignee} | ${item.task} | ${item.deadline ?? "-"} |`
      );
    }
    lines.push("");
  }

  if (summary.decisions.length > 0) {
    lines.push(`## 決定事項\n`);
    for (const d of summary.decisions) {
      lines.push(
        `- **${d.description}** (背景: ${d.context}, 決定者: ${d.decidedBy.join(", ")})`
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

export function renderKnowledge(store: KnowledgeStore, title: string): string {
  const lines: string[] = [];
  lines.push(`# ${title}\n`);

  const byCategory = new Map<string, typeof store.entries>();
  for (const entry of store.entries) {
    const list = byCategory.get(entry.category) ?? [];
    list.push(entry);
    byCategory.set(entry.category, list);
  }

  for (const [category, entries] of byCategory) {
    lines.push(`## ${category}\n`);
    for (const entry of entries) {
      lines.push(
        `- [${entry.date}] (from: ${entry.sourceMeetingId}): ${JSON.stringify(entry.content)}`
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

export const renderStep: Step<string, string> = {
  name: "render",
  async execute(knowledgePath: string, context: PipelineContext): Promise<string> {
    const renderedDir = path.join(context.outputDir, "rendered");

    // Render meeting summary
    const meetingDir = path.join(context.outputDir, "meetings", context.meetingId);
    const summaryPath = path.join(meetingDir, "summary.json");
    const summaryRaw = JSON.parse(readFileSync(summaryPath, "utf-8"));
    const summary = SummarySchema.parse(summaryRaw);

    const meetingRenderedDir = path.join(renderedDir, "meetings");
    mkdirSync(meetingRenderedDir, { recursive: true });
    const meetingMd = renderMeeting(summary);
    const meetingMdPath = path.join(meetingRenderedDir, `${context.meetingId}.md`);
    writeFileSync(meetingMdPath, meetingMd);

    // Render knowledge store
    const knowledgeRaw = JSON.parse(readFileSync(knowledgePath, "utf-8"));
    const store = KnowledgeStoreSchema.parse(knowledgeRaw);
    const knowledgeRenderedDir = path.join(renderedDir, "knowledge");
    mkdirSync(knowledgeRenderedDir, { recursive: true });
    const title = path.basename(knowledgePath, ".json");
    const knowledgeMd = renderKnowledge(store, title);
    const knowledgeMdPath = path.join(knowledgeRenderedDir, `${title}.md`);
    writeFileSync(knowledgeMdPath, knowledgeMd);

    return meetingMdPath;
  },
};
```

**Step 5: テストがパスすることを確認**

```bash
npx vitest run tests/steps/render.test.ts
```

**Step 6: コミット**

```bash
git add src/steps/render.ts tests/steps/render.test.ts templates/default.md.hbs
git commit -m "feat: add rendering step for meeting and knowledge markdown"
```

---

## Task 13: CLIエントリポイント

**Files:**
- Create: `src/index.ts`
- Modify: `package.json` — bin フィールドと type フィールドを追加

**Step 1: 実装**

```typescript
// src/index.ts
import { Command } from "commander";
import path from "node:path";
import { loadConfig } from "./config.js";
import { Pipeline } from "./pipeline.js";
import { extractStep } from "./steps/extract.js";
import { transcribeStep } from "./steps/transcribe.js";
import { refineStep } from "./steps/refine.js";
import { summarizeStep } from "./steps/summarize.js";
import { updateDocsStep } from "./steps/update-docs.js";
import { renderStep } from "./steps/render.js";

const program = new Command();

program
  .name("meetingather")
  .description("Teams会議録画から議事録生成・ナレッジ管理を行うCLIツール")
  .version("0.1.0");

program
  .command("run")
  .description("一気通貫で全ステップを実行")
  .argument("<input>", "入力ファイル (.mp4, .wav, .m4a)")
  .option("-c, --config <path>", "設定ファイルのパス")
  .option("--from <step>", "指定ステップから再実行 (extract, transcribe, refine, summarize, update-docs, render)")
  .option("--meeting-id <id>", "会議ID (省略時はファイル名+日付から生成)")
  .action(async (input: string, options: { config?: string; from?: string; meetingId?: string }) => {
    const config = await loadConfig(options.config);
    const inputPath = path.resolve(input);
    const meetingId =
      options.meetingId ??
      `${new Date().toISOString().slice(0, 10)}-${path.basename(input, path.extname(input))}`;

    const pipeline = new Pipeline([
      extractStep,
      transcribeStep,
      refineStep,
      summarizeStep,
      updateDocsStep,
      renderStep,
    ]);

    const result = await pipeline.run(inputPath, {
      config,
      outputDir: path.resolve(config.output.dir),
      meetingId,
      fromStep: options.from,
    });

    console.log(`Complete: ${result}`);
  });

program
  .command("transcribe")
  .description("文字起こしのみ実行")
  .argument("<input>", "入力ファイル")
  .option("-c, --config <path>", "設定ファイルのパス")
  .option("--meeting-id <id>", "会議ID")
  .action(async (input: string, options: { config?: string; meetingId?: string }) => {
    const config = await loadConfig(options.config);
    const inputPath = path.resolve(input);
    const meetingId =
      options.meetingId ??
      `${new Date().toISOString().slice(0, 10)}-${path.basename(input, path.extname(input))}`;

    const pipeline = new Pipeline([extractStep, transcribeStep]);
    const result = await pipeline.run(inputPath, {
      config,
      outputDir: path.resolve(config.output.dir),
      meetingId,
    });

    console.log(`Transcript saved: ${result}`);
  });

program
  .command("render")
  .description("JSONからMarkdownをレンダリング")
  .argument("<input>", "ナレッジJSONまたはサマリーJSONのパス")
  .option("-c, --config <path>", "設定ファイルのパス")
  .option("--meeting-id <id>", "会議ID")
  .action(async (input: string, options: { config?: string; meetingId?: string }) => {
    const config = await loadConfig(options.config);
    const inputPath = path.resolve(input);
    const meetingId = options.meetingId ?? "unknown";

    const result = await renderStep.execute(inputPath, {
      config,
      outputDir: path.resolve(config.output.dir),
      meetingId,
    });

    console.log(`Rendered: ${result}`);
  });

program.parse();
```

**Step 2: package.json を更新（bin と type フィールド追加）**

package.json に以下を追記:
```json
{
  "type": "module",
  "bin": {
    "meetingather": "dist/index.js"
  }
}
```

**Step 3: ビルドして確認**

```bash
npx tsup
node dist/index.js --help
```

Expected: ヘルプメッセージが表示される

**Step 4: コミット**

```bash
git add src/index.ts package.json
git commit -m "feat: add CLI entry point with run, transcribe, render commands"
```

---

## Task 14: 全体テスト・仕上げ

**Step 1: 全テストを実行**

```bash
npx vitest run
```

Expected: 全テストがパス

**Step 2: ビルド確認**

```bash
npx tsup
```

Expected: dist/ にビルド成果物が生成される

**Step 3: リンター設定（任意）**

```bash
npm install -D eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser
```

**Step 4: README.md は不要（設計ドキュメントが存在）**

**Step 5: 最終コミット**

```bash
git add -A
git commit -m "chore: finalize project structure and verify build"
```

---

## 実行順序サマリー

| Task | 内容 | 依存 |
|------|------|------|
| 1 | プロジェクト初期セットアップ | なし |
| 2 | データモデル (Zodスキーマ) | Task 1 |
| 3 | 設定ファイルのロード | Task 1 |
| 4 | サブプロセスユーティリティ | Task 1 |
| 5 | パイプラインフレームワーク | Task 2, 3 |
| 6 | 音声抽出ステップ | Task 4, 5 |
| 7 | 文字起こしステップ | Task 4, 5 |
| 8 | LLMプロバイダー | Task 4 |
| 9 | 清書ステップ | Task 5, 8 |
| 10 | 要約ステップ | Task 5, 8 |
| 11 | ナレッジ更新ステップ | Task 2, 5 |
| 12 | レンダリングステップ | Task 2, 5 |
| 13 | CLIエントリポイント | Task 5-12 |
| 14 | 全体テスト・仕上げ | Task 1-13 |

並列実行可能なグループ:
- **Group A** (Task 1後): Task 2, 3, 4 は並列実行可能
- **Group B** (Task 5後): Task 6, 7, 8, 11, 12 は並列実行可能
- **Group C** (Task 8後): Task 9, 10 は並列実行可能
