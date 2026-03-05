import { describe, it, expect } from "vitest";
import {
  UtteranceSchema,
  TranscriptSchema,
  SummarySchema,
  KnowledgeEntrySchema,
  KnowledgeStoreSchema,
  MetadataSchema,
} from "../../src/models/types.js";

describe("UtteranceSchema", () => {
  it("should validate a valid utterance", () => {
    const result = UtteranceSchema.safeParse({
      speaker: "SPEAKER_00",
      start: 0.5,
      end: 3.2,
      text: "こんにちは",
    });
    expect(result.success).toBe(true);
  });

  it("should reject utterance missing speaker", () => {
    const result = UtteranceSchema.safeParse({
      start: 0.5,
      end: 3.2,
      text: "こんにちは",
    });
    expect(result.success).toBe(false);
  });
});

describe("TranscriptSchema", () => {
  it("should validate a valid transcript", () => {
    const result = TranscriptSchema.safeParse({
      meetingId: "2026-03-05-weekly",
      date: "2026-03-05T10:00:00Z",
      participants: ["Alice", "Bob"],
      utterances: [
        { speaker: "Alice", start: 0, end: 2.5, text: "始めましょう" },
      ],
    });
    expect(result.success).toBe(true);
  });
});

describe("SummarySchema", () => {
  it("should validate a valid summary", () => {
    const result = SummarySchema.safeParse({
      meetingId: "2026-03-05-weekly",
      overview: "週次定例の内容",
      topics: [{ title: "進捗報告", summary: "順調に進行中", keyPoints: ["タスクA完了"] }],
      actionItems: [{ assignee: "Alice", task: "レビュー依頼" }],
      decisions: [{ description: "リリース日を3/10に決定", context: "スケジュール議論", decidedBy: ["Alice", "Bob"] }],
    });
    expect(result.success).toBe(true);
  });
});

describe("KnowledgeEntrySchema", () => {
  it("should validate a valid knowledge entry", () => {
    const result = KnowledgeEntrySchema.safeParse({
      sourceMeetingId: "2026-03-05-weekly",
      date: "2026-03-05T10:00:00Z",
      category: "decision",
      content: { description: "リリース日決定" },
    });
    expect(result.success).toBe(true);
  });
});

describe("KnowledgeStoreSchema", () => {
  it("should validate a knowledge store", () => {
    const result = KnowledgeStoreSchema.safeParse({
      entries: [{
        sourceMeetingId: "test",
        date: "2026-03-05T10:00:00Z",
        category: "decision",
        content: { x: 1 },
      }],
    });
    expect(result.success).toBe(true);
  });
});

describe("MetadataSchema", () => {
  it("should validate meeting metadata", () => {
    const result = MetadataSchema.safeParse({
      meetingId: "2026-03-05-weekly",
      title: "週次定例",
      date: "2026-03-05T10:00:00Z",
      inputFile: "meeting.mp4",
      participants: ["Alice", "Bob"],
    });
    expect(result.success).toBe(true);
  });
});
