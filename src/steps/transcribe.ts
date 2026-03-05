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

export const transcribeStep: Step<string, string> = {
  name: "transcribe",
  async execute(audioPath: string, context: PipelineContext): Promise<string> {
    const meetingDir = path.join(context.outputDir, "meetings", context.meetingId);
    const config = context.config.whisperx;
    const args = buildWhisperXArgs(audioPath, meetingDir, config);
    const result = await runCommand("whisperx", args);
    if (result.exitCode !== 0) throw new Error(`WhisperX failed: ${result.stderr}`);
    const baseName = path.basename(audioPath, path.extname(audioPath));
    const whisperxOutputPath = path.join(meetingDir, `${baseName}.json`);
    const raw = JSON.parse(readFileSync(whisperxOutputPath, "utf-8"));
    const transcript = parseWhisperXOutput(raw, context.meetingId);
    const transcriptPath = path.join(meetingDir, "transcript.json");
    writeFileSync(transcriptPath, JSON.stringify(transcript, null, 2));
    return transcriptPath;
  },
};
