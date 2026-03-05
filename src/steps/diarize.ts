import path from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { runCommand } from "../utils/subprocess.js";
import type { Step, PipelineContext } from "../pipeline.js";
import type { Transcript } from "../models/types.js";

export interface DiarizeSegment {
  start: number;
  end: number;
  speaker: string;
}

export function buildDiarizeScript(audioPath: string, outputPath: string): string {
  return [
    "import json",
    "from diarize import diarize",
    `result = diarize("${audioPath}")`,
    "segments = []",
    "for seg in result.segments:",
    '    segments.append({"start": seg.start, "end": seg.end, "speaker": seg.speaker})',
    `with open("${outputPath}", "w") as f:`,
    '    json.dump({"segments": segments}, f, ensure_ascii=False, indent=2)',
  ].join("\n");
}

export function assignSpeakers(transcript: Transcript, diarizeSegments: DiarizeSegment[]): Transcript {
  const utterances = transcript.utterances.map((utt) => {
    let bestSpeaker = "UNKNOWN";
    let maxOverlap = 0;

    for (const seg of diarizeSegments) {
      const overlapStart = Math.max(utt.start, seg.start);
      const overlapEnd = Math.min(utt.end, seg.end);
      const overlap = overlapEnd - overlapStart;
      if (overlap > maxOverlap) {
        maxOverlap = overlap;
        bestSpeaker = seg.speaker;
      }
    }

    return { ...utt, speaker: bestSpeaker };
  });

  const participants = [...new Set(utterances.map((u) => u.speaker))].filter((s) => s !== "UNKNOWN");
  return { ...transcript, utterances, participants };
}

export const diarizeStep: Step<string, string> = {
  name: "diarize",
  async execute(transcriptPath: string, context: PipelineContext): Promise<string> {
    const meetingDir = path.dirname(transcriptPath);
    const audioPath = path.join(meetingDir, "audio.wav");
    const diarizeOutputPath = path.join(meetingDir, "diarize.json");

    const script = buildDiarizeScript(audioPath, diarizeOutputPath);
    const result = await runCommand("uv", ["run", "python", "-c", script]);
    if (result.exitCode !== 0) throw new Error(`Diarize failed: ${result.stderr}`);

    const diarizeRaw = JSON.parse(readFileSync(diarizeOutputPath, "utf-8"));
    const transcript: Transcript = JSON.parse(readFileSync(transcriptPath, "utf-8"));
    const updated = assignSpeakers(transcript, diarizeRaw.segments);

    writeFileSync(transcriptPath, JSON.stringify(updated, null, 2));
    return transcriptPath;
  },
};
