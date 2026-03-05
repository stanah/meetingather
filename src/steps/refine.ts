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
