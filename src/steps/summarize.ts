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
    { "title": "議題名", "summary": "議題の要約", "keyPoints": ["要点1", "要点2"] }
  ],
  "actionItems": [
    { "assignee": "担当者名", "task": "タスク内容", "deadline": "期限（あれば）" }
  ],
  "decisions": [
    { "description": "決定事項", "context": "決定の背景", "decidedBy": ["決定者"] }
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
