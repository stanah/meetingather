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
