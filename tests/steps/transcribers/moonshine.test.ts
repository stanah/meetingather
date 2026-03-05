import { describe, it, expect } from "vitest";
import { buildMoonshineScript, parseMoonshineOutput } from "../../../src/steps/transcribers/moonshine.js";

describe("buildMoonshineScript", () => {
  it("should build a python script for moonshine transcription", () => {
    const script = buildMoonshineScript("/input/audio.wav", "/output/result.json", { language: "ja", model: "moonshine-tiny-ja" });
    expect(script).toContain("moonshine_voice");
    expect(script).toContain("/input/audio.wav");
    expect(script).toContain("/output/result.json");
    expect(script).toContain('get_model_for_language("ja")');
    expect(script).toContain("transcribe_without_streaming");
    expect(script).toContain("load_wav_file");
  });
});

describe("parseMoonshineOutput", () => {
  it("should parse moonshine json output into transcript", () => {
    const moonshineOutput = {
      lines: [
        { start: 0.0, end: 2.5, text: "こんにちは", speaker_index: 0 },
        { start: 3.0, end: 5.0, text: "始めましょう", speaker_index: 1 },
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
      lines: [{ start: 0.0, end: 2.5, text: "こんにちは" }],
    };
    const result = parseMoonshineOutput(moonshineOutput, "test-meeting");
    expect(result.utterances[0].speaker).toBe("UNKNOWN");
  });
});
