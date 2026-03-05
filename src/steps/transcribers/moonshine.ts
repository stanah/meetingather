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
    "import moonshine_voice as mv",
    `model_path, model_arch = mv.get_model_for_language("${config.language}")`,
    "t = mv.Transcriber(model_path=model_path, model_arch=model_arch)",
    `audio_data, sample_rate = mv.load_wav_file("${audioPath}")`,
    "result = t.transcribe_without_streaming(audio_data, sample_rate=sample_rate)",
    "lines = []",
    "for line in result.lines:",
    '    entry = {"start": line.start_time, "end": line.start_time + line.duration, "text": line.text}',
    "    if line.has_speaker_id:",
    '        entry["speaker_index"] = line.speaker_index',
    "    lines.append(entry)",
    "t.close()",
    `with open("${outputPath}", "w") as f:`,
    '    json.dump({"lines": lines}, f, ensure_ascii=False, indent=2)',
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
