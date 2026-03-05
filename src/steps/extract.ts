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
        if (result.exitCode !== 0) throw new Error(`ffmpeg failed: ${result.stderr}`);
      }
    } else if (isVideoFile(inputFile)) {
      const args = buildFfmpegArgs(inputFile, outputFile);
      const result = await runCommand("ffmpeg", args);
      if (result.exitCode !== 0) throw new Error(`ffmpeg failed: ${result.stderr}`);
    } else {
      throw new Error(`Unsupported file format: ${inputFile}`);
    }
    return outputFile;
  },
};
