# Transcriber Engine Switching Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** WhisperXとMoonshineの両方に対応し、config.yamlで切り替え可能なtranscriber基盤を構築する。

**Architecture:** 現在のWhisperX固定の`transcribe.ts`を、TranscriberEngine interfaceを通じて複数エンジンに対応する構成にリファクタリングする。configに`transcriber`セクションを追加し、`engine: "whisperx" | "moonshine"`で切り替える。各エンジンの実装は`src/steps/transcribers/`配下に分離する。

**Tech Stack:** TypeScript (ESM, Node16), Zod v4, Vitest, uv (Python仮想環境), WhisperX, moonshine-voice

---

## 前提知識

### プロジェクト構成
- パッケージマネージャ: pnpm
- テストフレームワーク: vitest
- ビルド: `pnpm build` (tsc)
- テスト実行: `pnpm test`
- Python仮想環境: uv
- 設定ファイル: `config.yaml` (cosmiconfig経由)

### 重要なZod v4パターン
ネストされたdefaultは `.default(() => SubSchema.parse({}))` パターンを使う。`.default({})` だとサブフィールドのdefaultが適用されない。

### 現在のtranscribe.tsの構造
- `buildWhisperXArgs()`: WhisperXのCLI引数を構築する純粋関数
- `parseWhisperXOutput()`: WhisperXのJSON出力をTranscript型に変換する純粋関数
- `transcribeStep`: PipelineのStepインターフェース実装。`context.config.whisperx`を参照

### Transcript型 (`src/models/types.ts`)
```typescript
{ meetingId: string, date: string, participants: string[], utterances: Utterance[] }
// Utterance: { speaker: string, start: number, end: number, text: string }
```

---

## Task 1: Config schemaにtranscriberセクションを追加

**Files:**
- Modify: `src/config.ts:19-23`
- Modify: `config.yaml:9-12`
- Test: `tests/config.test.ts`

**Step 1: テストを書く**

`tests/config.test.ts` に以下のテストを追加する（既存テストは残す）:

```typescript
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
```

**Step 2: テストが失敗することを確認**

Run: `pnpm test -- tests/config.test.ts`
Expected: FAIL — `config.transcriber` が存在しない

**Step 3: config.tsを修正**

`src/config.ts` で `WhisperXSchema` はそのまま残し、以下を追加・変更:

```typescript
const MoonshineSchema = z.object({
  language: z.string().default("ja"),
  model: z.string().default("moonshine-tiny-ja"),
});

const TranscriberSchema = z.object({
  engine: z.enum(["whisperx", "moonshine"]).default("whisperx"),
  whisperx: WhisperXSchema.default(() => WhisperXSchema.parse({})),
  moonshine: MoonshineSchema.default(() => MoonshineSchema.parse({})),
});
```

`ConfigSchema` を変更:
- `whisperx` プロパティを `transcriber` に置き換え:
```typescript
export const ConfigSchema = z.object({
  llm: LLMSchema.default(() => LLMSchema.parse({})),
  transcriber: TranscriberSchema.default(() => TranscriberSchema.parse({})),
  output: OutputSchema.default(() => OutputSchema.parse({})),
  knowledge: KnowledgeSchema.default(() => KnowledgeSchema.parse({})),
});
```

**Step 4: テストが通ることを確認**

Run: `pnpm test -- tests/config.test.ts`
Expected: PASS

**Step 5: config.yamlを更新**

```yaml
transcriber:
  engine: whisperx
  whisperx:
    language: ja
    model: large-v3
    device: cpu
  moonshine:
    language: ja
    model: moonshine-tiny-ja
```

**Step 6: コミット**

```bash
git add src/config.ts config.yaml tests/config.test.ts
git commit -m "feat: add transcriber engine config with whisperx/moonshine support"
```

---

## Task 2: WhisperXエンジンを分離

**Files:**
- Create: `src/steps/transcribers/whisperx.ts`
- Create: `tests/steps/transcribers/whisperx.test.ts`

**Step 1: テストファイルを作成**

`tests/steps/transcribers/whisperx.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { buildWhisperXArgs, parseWhisperXOutput } from "../../../src/steps/transcribers/whisperx.js";

describe("buildWhisperXArgs", () => {
  it("should build correct whisperx args", () => {
    const args = buildWhisperXArgs("/input/audio.wav", "/output", { language: "ja", model: "large-v3", device: "cpu" });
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
        { start: 0.0, end: 2.5, text: "hello", speaker: "SPEAKER_00" },
        { start: 3.0, end: 5.0, text: "world", speaker: "SPEAKER_01" },
      ],
    };
    const result = parseWhisperXOutput(whisperxOutput, "test-meeting");
    expect(result.meetingId).toBe("test-meeting");
    expect(result.utterances).toHaveLength(2);
    expect(result.participants).toEqual(["SPEAKER_00", "SPEAKER_01"]);
  });

  it("should handle segments without speaker", () => {
    const whisperxOutput = { segments: [{ start: 0.0, end: 2.5, text: "hello" }] };
    const result = parseWhisperXOutput(whisperxOutput, "test-meeting");
    expect(result.utterances[0].speaker).toBe("UNKNOWN");
  });
});
```

**Step 2: テストが失敗することを確認**

Run: `pnpm test -- tests/steps/transcribers/whisperx.test.ts`
Expected: FAIL — モジュールが存在しない

**Step 3: WhisperXエンジンを実装**

`src/steps/transcribers/whisperx.ts`:

```typescript
import path from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { runCommand } from "../../utils/subprocess.js";
import type { Transcript } from "../../models/types.js";

interface WhisperXConfig {
  language: string;
  model: string;
  device: string;
}

export function buildWhisperXArgs(audioPath: string, outputDir: string, config: WhisperXConfig): string[] {
  return [audioPath, "--diarize", "--language", config.language, "--model", config.model, "--device", config.device, "--output_format", "json", "--output_dir", outputDir];
}

export function parseWhisperXOutput(raw: { segments: Array<{ start: number; end: number; text: string; speaker?: string }> }, meetingId: string): Transcript {
  const utterances = raw.segments.map((seg) => ({
    speaker: seg.speaker ?? "UNKNOWN",
    start: seg.start,
    end: seg.end,
    text: seg.text,
  }));
  const participants = [...new Set(utterances.map((u) => u.speaker))];
  return { meetingId, date: new Date().toISOString(), participants, utterances };
}

export async function transcribeWithWhisperX(audioPath: string, meetingDir: string, config: WhisperXConfig, meetingId: string): Promise<string> {
  const args = buildWhisperXArgs(audioPath, meetingDir, config);
  const result = await runCommand("whisperx", args);
  if (result.exitCode !== 0) throw new Error(`WhisperX failed: ${result.stderr}`);
  const baseName = path.basename(audioPath, path.extname(audioPath));
  const whisperxOutputPath = path.join(meetingDir, `${baseName}.json`);
  const raw = JSON.parse(readFileSync(whisperxOutputPath, "utf-8"));
  const transcript = parseWhisperXOutput(raw, meetingId);
  const transcriptPath = path.join(meetingDir, "transcript.json");
  writeFileSync(transcriptPath, JSON.stringify(transcript, null, 2));
  return transcriptPath;
}
```

**Step 4: テストが通ることを確認**

Run: `pnpm test -- tests/steps/transcribers/whisperx.test.ts`
Expected: PASS

**Step 5: コミット**

```bash
git add src/steps/transcribers/whisperx.ts tests/steps/transcribers/whisperx.test.ts
git commit -m "feat: extract whisperx engine into separate module"
```

---

## Task 3: Moonshineエンジンを実装

**Files:**
- Create: `src/steps/transcribers/moonshine.ts`
- Create: `tests/steps/transcribers/moonshine.test.ts`

**Step 1: テストファイルを作成**

`tests/steps/transcribers/moonshine.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { buildMoonshineScript, parseMoonshineOutput } from "../../../src/steps/transcribers/moonshine.js";

describe("buildMoonshineScript", () => {
  it("should build a python script for moonshine transcription", () => {
    const script = buildMoonshineScript("/input/audio.wav", "/output/result.json", { language: "ja", model: "moonshine-tiny-ja" });
    expect(script).toContain("moonshine_voice");
    expect(script).toContain("/input/audio.wav");
    expect(script).toContain("/output/result.json");
    expect(script).toContain("moonshine-tiny-ja");
  });
});

describe("parseMoonshineOutput", () => {
  it("should parse moonshine json output into transcript", () => {
    const moonshineOutput = {
      lines: [
        { start: 0.0, end: 2.5, text: "hello", speaker_index: 0 },
        { start: 3.0, end: 5.0, text: "world", speaker_index: 1 },
      ],
    };
    const result = parseMoonshineOutput(moonshineOutput, "test-meeting");
    expect(result.meetingId).toBe("test-meeting");
    expect(result.utterances).toHaveLength(2);
    expect(result.utterances[0].speaker).toBe("SPEAKER_00");
    expect(result.utterances[1].speaker).toBe("SPEAKER_01");
    expect(result.participants).toEqual(["SPEAKER_00", "SPEAKER_01"]);
  });

  it("should handle lines without speaker_index", () => {
    const moonshineOutput = {
      lines: [{ start: 0.0, end: 2.5, text: "hello" }],
    };
    const result = parseMoonshineOutput(moonshineOutput, "test-meeting");
    expect(result.utterances[0].speaker).toBe("UNKNOWN");
  });
});
```

**Step 2: テストが失敗することを確認**

Run: `pnpm test -- tests/steps/transcribers/moonshine.test.ts`
Expected: FAIL — モジュールが存在しない

**Step 3: Moonshineエンジンを実装**

`src/steps/transcribers/moonshine.ts`:

```typescript
import path from "node:path";
import { writeFileSync } from "node:fs";
import { runCommand } from "../../utils/subprocess.js";
import type { Transcript } from "../../models/types.js";

interface MoonshineConfig {
  language: string;
  model: string;
}

interface MoonshineSegment {
  start: number;
  end: number;
  text: string;
  speaker_index?: number;
}

export function buildMoonshineScript(audioPath: string, outputPath: string, config: MoonshineConfig): string {
  return `
import json
from moonshine_voice import Transcriber

transcriber = Transcriber(model_name="${config.model}")
result = transcriber.transcribe("${audioPath}")
lines = []
for line in result.lines:
    entry = {"start": line.start, "end": line.end, "text": line.text}
    if hasattr(line, "speaker_index") and line.speaker_index is not None:
        entry["speaker_index"] = line.speaker_index
    lines.append(entry)
with open("${outputPath}", "w") as f:
    json.dump({"lines": lines}, f, ensure_ascii=False, indent=2)
`.trim();
}

export function parseMoonshineOutput(raw: { lines: MoonshineSegment[] }, meetingId: string): Transcript {
  const utterances = raw.lines.map((line) => ({
    speaker: line.speaker_index != null ? `SPEAKER_${String(line.speaker_index).padStart(2, "0")}` : "UNKNOWN",
    start: line.start,
    end: line.end,
    text: line.text,
  }));
  const participants = [...new Set(utterances.map((u) => u.speaker))];
  return { meetingId, date: new Date().toISOString(), participants, utterances };
}

export async function transcribeWithMoonshine(audioPath: string, meetingDir: string, config: MoonshineConfig, meetingId: string): Promise<string> {
  const outputPath = path.join(meetingDir, "moonshine_raw.json");
  const script = buildMoonshineScript(audioPath, outputPath, config);
  const result = await runCommand("uv", ["run", "python", "-c", script]);
  if (result.exitCode !== 0) throw new Error(`Moonshine failed: ${result.stderr}`);
  const raw = JSON.parse((await import("node:fs")).readFileSync(outputPath, "utf-8"));
  const transcript = parseMoonshineOutput(raw, meetingId);
  const transcriptPath = path.join(meetingDir, "transcript.json");
  writeFileSync(transcriptPath, JSON.stringify(transcript, null, 2));
  return transcriptPath;
}
```

**Note:** MoonshineのPython APIの正確なインターフェースは実際のインストール後に調整が必要になる可能性がある。`buildMoonshineScript`はPythonスクリプトを文字列で生成し、`uv run python -c` で実行する。

**Step 4: テストが通ることを確認**

Run: `pnpm test -- tests/steps/transcribers/moonshine.test.ts`
Expected: PASS

**Step 5: コミット**

```bash
git add src/steps/transcribers/moonshine.ts tests/steps/transcribers/moonshine.test.ts
git commit -m "feat: add moonshine transcriber engine"
```

---

## Task 4: transcribeStepをリファクタリングしてエンジン切り替えに対応

**Files:**
- Modify: `src/steps/transcribe.ts:1-45`
- Modify: `tests/steps/transcribe.test.ts:1-41`

**Step 1: テストを書き換え**

`tests/steps/transcribe.test.ts` を以下に書き換え:

```typescript
import { describe, it, expect } from "vitest";
import { getTranscriberEngine } from "../../src/steps/transcribe.js";

describe("getTranscriberEngine", () => {
  it("should return whisperx for whisperx engine", () => {
    expect(getTranscriberEngine("whisperx")).toBe("whisperx");
  });

  it("should return moonshine for moonshine engine", () => {
    expect(getTranscriberEngine("moonshine")).toBe("moonshine");
  });

  it("should throw for unknown engine", () => {
    expect(() => getTranscriberEngine("unknown" as any)).toThrow("Unknown transcriber engine: unknown");
  });
});
```

**Step 2: テストが失敗することを確認**

Run: `pnpm test -- tests/steps/transcribe.test.ts`
Expected: FAIL — `getTranscriberEngine` が存在しない

**Step 3: transcribe.tsを書き換え**

`src/steps/transcribe.ts`:

```typescript
import path from "node:path";
import { mkdirSync } from "node:fs";
import type { Step, PipelineContext } from "../pipeline.js";
import { transcribeWithWhisperX } from "./transcribers/whisperx.js";
import { transcribeWithMoonshine } from "./transcribers/moonshine.js";

export function getTranscriberEngine(engine: string): string {
  if (engine !== "whisperx" && engine !== "moonshine") {
    throw new Error(`Unknown transcriber engine: ${engine}`);
  }
  return engine;
}

export const transcribeStep: Step<string, string> = {
  name: "transcribe",
  async execute(audioPath: string, context: PipelineContext): Promise<string> {
    const meetingDir = path.join(context.outputDir, "meetings", context.meetingId);
    mkdirSync(meetingDir, { recursive: true });
    const engine = getTranscriberEngine(context.config.transcriber.engine);

    if (engine === "whisperx") {
      return transcribeWithWhisperX(audioPath, meetingDir, context.config.transcriber.whisperx, context.meetingId);
    } else {
      return transcribeWithMoonshine(audioPath, meetingDir, context.config.transcriber.moonshine, context.meetingId);
    }
  },
};
```

**Step 4: テストが通ることを確認**

Run: `pnpm test -- tests/steps/transcribe.test.ts`
Expected: PASS

**Step 5: 全テストが通ることを確認**

Run: `pnpm test`
Expected: ALL PASS

**Note:** 既存テストで `context.config.whisperx` を参照している箇所があれば `context.config.transcriber.whisperx` に修正する。特に `tests/pipeline.test.ts` などを確認すること。

**Step 6: コミット**

```bash
git add src/steps/transcribe.ts tests/steps/transcribe.test.ts
git commit -m "refactor: transcribe step dispatches to engine based on config"
```

---

## Task 5: 旧テスト・旧importの整理と全体動作確認

**Files:**
- Delete: 旧 `transcribe.ts` のWhisperX固有エクスポート（既にTask 4で削除済み）
- Modify: 他ファイルの `config.whisperx` 参照を `config.transcriber.whisperx` に修正
- Test: 全テスト

**Step 1: grepで旧参照を検索**

Run: `grep -r "config\.whisperx" src/ tests/`
Expected: Task 1, 4で既に修正済みなら結果なし。残っていれば修正。

**Step 2: grepで旧importを検索**

Run: `grep -r "from.*steps/transcribe" src/ tests/`
`buildWhisperXArgs` や `parseWhisperXOutput` を `src/steps/transcribe.ts` から直接importしている箇所があれば `src/steps/transcribers/whisperx.ts` に変更。

**Step 3: ビルド確認**

Run: `pnpm build`
Expected: 成功、エラーなし

**Step 4: 全テスト実行**

Run: `pnpm test`
Expected: ALL PASS

**Step 5: コミット**

```bash
git add -A
git commit -m "chore: clean up old whisperx references, all tests pass"
```

---

## Task 6: Moonshineのインストールと動作確認（手動）

**Files:** なし（環境セットアップのみ）

**Step 1: moonshine-voiceをインストール**

```bash
uv pip install moonshine-voice
```

**Step 2: Moonshineの基本動作を確認**

```bash
uv run python -c "from moonshine_voice import Transcriber; print('Moonshine import OK')"
```

**Step 3: テスト音声で話者分離を確認**

既存のテスト音声 `/tmp/meetingather-test.wav` を使用:

```bash
uv run python -c "
from moonshine_voice import Transcriber
t = Transcriber(model_name='moonshine-tiny-ja')
result = t.transcribe('/tmp/meetingather-test.wav')
for line in result.lines:
    speaker = getattr(line, 'speaker_index', None)
    print(f'[Speaker {speaker}] {line.text}')
"
```

**Step 4: 結果を確認し、APIの差異があればTask 3のコードを修正**

Moonshineの実際のAPI（`Transcriber`クラスのメソッド名、戻り値の構造）がTask 3の実装と異なる場合、`src/steps/transcribers/moonshine.ts`のPythonスクリプトとパーサーを修正する。

---

## 依存関係

```
Task 1 (config) → Task 2 (whisperx分離) → Task 4 (transcribeリファクタ) → Task 5 (整理)
                → Task 3 (moonshine実装) ↗
Task 6 (moonshineインストール・動作確認) は Task 5 完了後
```

Task 2とTask 3は並列実行可能。
