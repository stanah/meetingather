import { describe, it, expect } from "vitest";
import { buildRefinePrompt } from "../../src/steps/refine.js";
import type { Transcript } from "../../src/models/types.js";

describe("buildRefinePrompt", () => {
  it("should include utterances in the prompt", () => {
    const transcript: Transcript = {
      meetingId: "test",
      date: "2026-03-05T10:00:00Z",
      participants: ["SPEAKER_00", "SPEAKER_01"],
      utterances: [
        { speaker: "SPEAKER_00", start: 0, end: 2, text: "えーと、こんにちは" },
        { speaker: "SPEAKER_01", start: 3, end: 5, text: "あの、はい、始めましょう" },
      ],
    };
    const prompt = buildRefinePrompt(transcript);
    expect(prompt).toContain("えーと、こんにちは");
    expect(prompt).toContain("SPEAKER_00");
    expect(prompt).toContain("JSON");
  });
});
