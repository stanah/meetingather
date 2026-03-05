import path from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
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
  return [
    "import json",
    "from moonshine_voice import Transcriber",
    `transcriber = Transcriber(model_name="${config.model}")`,
    `result = transcriber.transcribe("${audioPath}")`,
    "lines = []",
    "for line in result.lines:",
    '    entry = {"start": line.start, "end": line.end, "text": line.text}',
    '    if hasattr(line, "speaker_index") and line.speaker_index is not None:',
    '        entry["speaker_index"] = line.speaker_index',
    "    lines.append(entry)",
    `with open("${outputPath}", "w") as f:`,
    "    json.dump({\"lines\": lines}, f, ensure_ascii=False, indent=2)",
  ].join("\n");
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
  const raw = JSON.parse(readFileSync(outputPath, "utf-8"));
  const transcript = parseMoonshineOutput(raw, meetingId);
  const transcriptPath = path.join(meetingDir, "transcript.json");
  writeFileSync(transcriptPath, JSON.stringify(transcript, null, 2));
  return transcriptPath;
}
