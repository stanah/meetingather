import { describe, it, expect } from "vitest";
import { buildWhisperXArgs, parseWhisperXOutput } from "../../../src/steps/transcribers/whisperx.js";

describe("buildWhisperXArgs", () => {
  it("should build correct whisperx args", () => {
    const args = buildWhisperXArgs("/input/audio.wav", "/output", { language: "ja", model: "large-v3", device: "cpu" });
    expect(args).not.toContain("--diarize");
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
        { start: 0.0, end: 2.5, text: "こんにちは", speaker: "SPEAKER_00" },
        { start: 3.0, end: 5.0, text: "始めましょう", speaker: "SPEAKER_01" },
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
    const whisperxOutput = { segments: [{ start: 0.0, end: 2.5, text: "こんにちは" }] };
    const result = parseWhisperXOutput(whisperxOutput, "test-meeting");
    expect(result.utterances[0].speaker).toBe("UNKNOWN");
  });
});
