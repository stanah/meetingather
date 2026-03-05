import { describe, it, expect } from "vitest";
import { buildDiarizeScript, assignSpeakers } from "../../src/steps/diarize.js";
import type { Transcript } from "../../src/models/types.js";

describe("buildDiarizeScript", () => {
  it("should build a python script for diarize", () => {
    const script = buildDiarizeScript("/input/audio.wav", "/output/diarize.json");
    expect(script).toContain("from diarize import diarize");
    expect(script).toContain("/input/audio.wav");
    expect(script).toContain("/output/diarize.json");
  });
});

describe("assignSpeakers", () => {
  it("should assign speakers to utterances based on time overlap", () => {
    const transcript: Transcript = {
      meetingId: "test",
      date: "2026-03-06T00:00:00Z",
      participants: ["UNKNOWN"],
      utterances: [
        { speaker: "UNKNOWN", start: 0.0, end: 3.0, text: "こんにちは" },
        { speaker: "UNKNOWN", start: 4.0, end: 7.0, text: "進捗報告です" },
        { speaker: "UNKNOWN", start: 8.0, end: 11.0, text: "了解しました" },
      ],
    };
    const diarizeSegments = [
      { start: 0.0, end: 3.5, speaker: "SPEAKER_00" },
      { start: 3.5, end: 7.5, speaker: "SPEAKER_01" },
      { start: 7.5, end: 11.0, speaker: "SPEAKER_00" },
    ];

    const result = assignSpeakers(transcript, diarizeSegments);
    expect(result.utterances[0].speaker).toBe("SPEAKER_00");
    expect(result.utterances[1].speaker).toBe("SPEAKER_01");
    expect(result.utterances[2].speaker).toBe("SPEAKER_00");
    expect(result.participants).toEqual(["SPEAKER_00", "SPEAKER_01"]);
  });

  it("should keep UNKNOWN if no diarize segment overlaps", () => {
    const transcript: Transcript = {
      meetingId: "test",
      date: "2026-03-06T00:00:00Z",
      participants: ["UNKNOWN"],
      utterances: [
        { speaker: "UNKNOWN", start: 100.0, end: 105.0, text: "遠い未来" },
      ],
    };
    const diarizeSegments = [
      { start: 0.0, end: 10.0, speaker: "SPEAKER_00" },
    ];

    const result = assignSpeakers(transcript, diarizeSegments);
    expect(result.utterances[0].speaker).toBe("UNKNOWN");
  });

  it("should pick the speaker with maximum overlap", () => {
    const transcript: Transcript = {
      meetingId: "test",
      date: "2026-03-06T00:00:00Z",
      participants: ["UNKNOWN"],
      utterances: [
        { speaker: "UNKNOWN", start: 3.0, end: 7.0, text: "境界" },
      ],
    };
    // SPEAKER_00: overlap 0.5s (3.0-3.5), SPEAKER_01: overlap 3.5s (3.5-7.0)
    const diarizeSegments = [
      { start: 0.0, end: 3.5, speaker: "SPEAKER_00" },
      { start: 3.5, end: 8.0, speaker: "SPEAKER_01" },
    ];

    const result = assignSpeakers(transcript, diarizeSegments);
    expect(result.utterances[0].speaker).toBe("SPEAKER_01");
  });
});
